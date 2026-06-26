import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { clearSession } from '../auth/session';
import { LoginToggle } from './LoginToggle';

function renderToggle(initialLoggedIn = false) {
  return render(
    <AuthProvider initialLoggedIn={initialLoggedIn}>
      <LoginToggle />
    </AuthProvider>,
  );
}

describe('LoginToggle / account control', () => {
  afterEach(() => clearSession());

  it('shows only a login button when logged out', () => {
    renderToggle(false);

    expect(screen.getByRole('button', { name: /^log in$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /account menu/i })).not.toBeInTheDocument();
  });

  it('shows an avatar whose menu reveals logout when logged in', async () => {
    const user = userEvent.setup();
    renderToggle(true);

    // The blueprint avatar identifies the session; logout is tucked in its menu.
    expect(screen.getByRole('img', { name: /user [0-9a-z]+/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^log out$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /account menu/i }));
    expect(screen.getByRole('button', { name: /^log out$/i })).toBeInTheDocument();
  });

  it('closes the menu when clicking outside', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider initialLoggedIn>
        <LoginToggle />
        <button type="button">outside</button>
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /account menu/i }));
    expect(screen.getByRole('button', { name: /^log out$/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /outside/i }));
    expect(screen.queryByRole('button', { name: /^log out$/i })).not.toBeInTheDocument();
  });
});
