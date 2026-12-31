import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { redirectTo } from './lib/navigation';
import { fakeGateway, renderApp } from './test-utils';

vi.mock('./lib/navigation', () => ({ redirectTo: vi.fn() }));

const STATE = 's'.repeat(30);

describe('Google button', () => {
  it('is hidden when the server has Google sign-in switched off', async () => {
    fakeGateway(null, '123456', { google: false });
    renderApp('/welcome');
    await screen.findByLabelText(/email/i);
    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
  });

  it('is shown when enabled and sends the person to Google', async () => {
    const gw = fakeGateway(null, '123456', { google: true });
    const user = userEvent.setup();
    renderApp('/welcome');
    await user.click(await screen.findByRole('button', { name: /continue with google/i }));
    expect(gw.calls.map((c) => c.op)).toContain('auth.googleStart');
    expect(redirectTo).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?state=abc');
  });
});

describe('Google callback page', () => {
  it('hands the code and state to the server and lands on Today', async () => {
    const gw = fakeGateway(null, '123456', { google: true });
    renderApp(`/auth/google/callback?code=goodcodegoodcode&state=${STATE}`);
    expect(await screen.findByRole('heading', { name: /good (morning|afternoon|evening|night), osama/i })).toBeInTheDocument();
    expect(gw.calls.find((c) => c.op === 'auth.googleCallback')?.payload).toEqual({ code: 'goodcodegoodcode', state: STATE });
  });

  it('explains a failed sign-in and offers a way back', async () => {
    fakeGateway(null, '123456', { google: true });
    renderApp(`/auth/google/callback?code=badcodebadcode&state=${STATE}`);
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn’t work/i);
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/welcome');
  });

  it('treats a cancelled consent as a normal outcome, without calling the server', async () => {
    const gw = fakeGateway(null, '123456', { google: true });
    renderApp('/auth/google/callback?error=access_denied');
    expect(await screen.findByRole('alert')).toHaveTextContent(/cancelled/i);
    expect(gw.calls.some((c) => c.op === 'auth.googleCallback')).toBe(false);
  });

  it('sends visitors with no code back to the welcome screen', async () => {
    fakeGateway(null, '123456', { google: true });
    renderApp('/auth/google/callback');
    expect(await screen.findByRole('heading', { name: /sign in or create your account/i })).toBeInTheDocument();
  });
});
