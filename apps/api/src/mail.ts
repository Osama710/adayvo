export interface Mailer {
  sendLoginCode(to: string, code: string): Promise<void>;
}

/** Development only: prints the code to the terminal. Never used in production. */
export class ConsoleMailer implements Mailer {
  async sendLoginCode(to: string, code: string) {
    console.log(`[dev mail] sign-in code for ${to}: ${code}`);
  }
}

/** Sends through Resend's HTTP API. Not yet exercised against the real service. */
export class ResendMailer implements Mailer {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}
  async sendLoginCode(to: string, code: string) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [to],
        subject: 'Your ADAYVO sign-in code',
        text: `Your ADAYVO sign-in code is ${code}. It expires in 10 minutes.\n\nIf you did not ask for it, you can ignore this email.`,
      }),
    });
    if (!res.ok) throw new Error(`mail provider responded ${res.status}`);
  }
}

/** Fails closed so a misconfigured production deploy can never silently drop or leak codes. */
export class DisabledMailer implements Mailer {
  async sendLoginCode(): Promise<void> {
    throw new Error('mail is not configured');
  }
}

export function makeMailer(env: { APP_ENV?: string; RESEND_API_KEY?: string; MAIL_FROM?: string }): Mailer {
  if (env.RESEND_API_KEY && env.MAIL_FROM) return new ResendMailer(env.RESEND_API_KEY, env.MAIL_FROM);
  return env.APP_ENV === 'development' ? new ConsoleMailer() : new DisabledMailer();
}
