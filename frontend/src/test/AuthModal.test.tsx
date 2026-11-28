import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthModal } from '../components/AuthModal';

describe('AuthModal Component', () => {
  it('renders login view with mobile number and country selector by default', () => {
    const onSuccess = vi.fn();
    render(<AuthModal isOpen={true} onSuccess={onSuccess} />);

    expect(screen.getByText(/ChatMee/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/4155552671/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue \/ Send OTP/i })).toBeInTheDocument();
  });

  it('switches between Mobile and Gmail login methods', () => {
    const onSuccess = vi.fn();
    render(<AuthModal isOpen={true} onSuccess={onSuccess} />);

    // Click Gmail tab
    const gmailTab = screen.getByRole('button', { name: /Gmail \/ Email/i });
    fireEvent.click(gmailTab);

    expect(screen.getByPlaceholderText(/you@gmail.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In with Gmail/i })).toBeInTheDocument();
  });

  it('switches to Registration mode with strict 10-step mobile field sequence', () => {
    const onSuccess = vi.fn();
    render(<AuthModal isOpen={true} onSuccess={onSuccess} />);

    const createAccBtn = screen.getByRole('button', { name: /Create Account/i });
    fireEvent.click(createAccBtn);

    // Common fields
    expect(screen.getByPlaceholderText(/Jane/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Doe/i)).toBeInTheDocument();

    // Verify phone button on right
    expect(screen.getByRole('button', { name: /Verify/i })).toBeInTheDocument();

    // Password labeled with unlock requirement
    expect(screen.getByText(/8\. New Password \(Unlocked after verification\)/i)).toBeInTheDocument();
  });

  it('switches to Gmail Registration with strict 9-step field sequence', () => {
    const onSuccess = vi.fn();
    render(<AuthModal isOpen={true} onSuccess={onSuccess} />);

    // Switch to create account
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    // Switch to Gmail
    fireEvent.click(screen.getByRole('button', { name: /Gmail \/ Email/i }));

    expect(screen.getByPlaceholderText(/you@gmail.com/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify/i })).toBeInTheDocument();
    expect(screen.getByText(/7\. New Password \(Unlocked after verification\)/i)).toBeInTheDocument();
  });

  it('supports separate forgot password flows for Mobile and Gmail', () => {
    const onSuccess = vi.fn();
    render(<AuthModal isOpen={true} onSuccess={onSuccess} />);

    // In mobile mode, click forgot password
    const forgotMobile = screen.getByText(/Forgot password for mobile\?/i);
    fireEvent.click(forgotMobile);

    expect(screen.getByText(/Reset Password via Mobile/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/4155552671/i)).toBeInTheDocument();

    // Return to sign in
    fireEvent.click(screen.getByText(/← Back to Sign In/i));

    // Switch to Gmail
    fireEvent.click(screen.getByRole('button', { name: /Gmail \/ Email/i }));
    const forgotEmail = screen.getByText(/Forgot password for Gmail\?/i);
    fireEvent.click(forgotEmail);

    expect(screen.getByText(/Reset Password via Gmail/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/you@gmail.com/i)).toBeInTheDocument();
  });
});
