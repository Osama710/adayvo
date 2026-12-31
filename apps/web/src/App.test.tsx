import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeGateway, makeUser, renderApp } from './test-utils';

describe('signing in', () => {
  it('sends anonymous visitors to the welcome screen', async () => {
    fakeGateway();
    renderApp('/today');
    expect(await screen.findByRole('heading', { name: /sign in or create your account/i })).toBeInTheDocument();
  });

  it('signs a new person in with an emailed code and shows onboarding', async () => {
    const gw = fakeGateway();
    const user = userEvent.setup();
    renderApp('/today');

    await user.type(await screen.findByLabelText(/email/i), 'me@example.com');
    await user.click(screen.getByRole('button', { name: /send me a code/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), '123456');

    expect(await screen.findByRole('heading', { name: /set up the basics/i })).toBeInTheDocument();
    expect(gw.calls.map((c) => c.op)).toEqual(['user.me', 'meta.features', 'auth.requestCode', 'auth.verifyCode']);
    expect(gw.calls.find((c) => c.op === 'auth.requestCode')?.payload).toEqual({ email: 'me@example.com' });
  });

  it('explains a wrong code and lets them try again', async () => {
    fakeGateway();
    const user = userEvent.setup();
    renderApp('/welcome');
    await user.type(await screen.findByLabelText(/email/i), 'me@example.com');
    await user.click(screen.getByRole('button', { name: /send me a code/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), '000000');
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn’t work/i);
    expect(screen.getByLabelText(/6-digit code/i)).toHaveValue('');
  });

  it('only accepts digits in the code field', async () => {
    fakeGateway();
    const user = userEvent.setup();
    renderApp('/welcome');
    await user.type(await screen.findByLabelText(/email/i), 'me@example.com');
    await user.click(screen.getByRole('button', { name: /send me a code/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), '12ab3');
    expect(screen.getByLabelText(/6-digit code/i)).toHaveValue('123');
  });

  it('saves onboarding choices, then opens Today with a greeting', async () => {
    const gw = fakeGateway(makeUser());
    const user = userEvent.setup();
    renderApp('/onboarding');
    await user.type(await screen.findByLabelText(/what should we call you/i), 'Osama');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByRole('heading', { name: /good (morning|afternoon|evening|night), osama/i })).toBeInTheDocument();
    const update = gw.calls.find((c) => c.op === 'user.updateProfile');
    expect(update?.payload).toMatchObject({ displayName: 'Osama' });
  });

  it('lets people skip onboarding without saving anything', async () => {
    const gw = fakeGateway(makeUser({ timeZone: 'Asia/Karachi' }));
    const user = userEvent.setup();
    renderApp('/onboarding');
    await user.click(await screen.findByRole('button', { name: /skip for now/i }));
    expect(await screen.findByRole('heading', { name: /good (morning|afternoon|evening|night)/i })).toBeInTheDocument();
    expect(gw.calls.some((c) => c.op === 'user.updateProfile')).toBe(false);
  });
});

describe('signed-in app', () => {
  it('shows real setup progress on Today and honest placeholders elsewhere', async () => {
    fakeGateway(makeUser({ displayName: 'Osama', timeZone: 'Asia/Karachi' }));
    const user = userEvent.setup();
    renderApp('/today');
    expect(await screen.findByText(/2 of 3 done/i)).toBeInTheDocument();
    expect(screen.queryByText(/day streak|\d+ ?kcal|steps today/i)).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: /fitness/i })[0]!);
    expect(await screen.findByRole('heading', { name: /fitness is being built/i })).toBeInTheDocument();
  });

  it('saves profile edits only when something changed', async () => {
    const gw = fakeGateway(makeUser({ displayName: 'Osama' }));
    const user = userEvent.setup();
    renderApp('/profile');
    const save = await screen.findByRole('button', { name: /save changes/i });
    expect(save).toBeDisabled();

    const name = screen.getByLabelText(/^name$/i);
    await user.clear(name);
    await user.type(name, 'Osama Khan');
    expect(save).toBeEnabled();
    await user.click(save);

    expect(await screen.findByText('Saved')).toBeInTheDocument();
    const update = gw.calls.find((c) => c.op === 'user.updateProfile');
    expect(update?.payload).toEqual({ displayName: 'Osama Khan' });
  });

  it('switches the theme and remembers it', async () => {
    fakeGateway(makeUser({ displayName: 'Osama' }));
    const user = userEvent.setup();
    renderApp('/profile');
    await user.click(await screen.findByRole('radio', { name: /dark/i }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('adayvo-theme')).toBe('dark');
    await user.click(screen.getByRole('radio', { name: /light/i }));
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('lists devices and signs another one out', async () => {
    const gw = fakeGateway(makeUser({ displayName: 'Osama' }));
    const user = userEvent.setup();
    renderApp('/profile');
    const devices = await screen.findByRole('region', { name: /signed-in devices/i });
    expect(await within(devices).findByText(/this device/i)).toBeInTheDocument();
    await user.click(within(devices).getByRole('button', { name: /sign out/i }));
    await waitFor(() => expect(gw.calls.some((c) => c.op === 'session.revoke')).toBe(true));
    expect(await screen.findByText(/device signed out/i)).toBeInTheDocument();
  });

  it('signs out and returns to the welcome screen', async () => {
    fakeGateway(makeUser({ displayName: 'Osama' }));
    const user = userEvent.setup();
    renderApp('/profile');
    const account = await screen.findByRole('region', { name: /^account$/i });
    await user.click(within(account).getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /sign in or create your account/i })).toBeInTheDocument();
  });
});
