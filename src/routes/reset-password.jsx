import { createFileRoute, Navigate } from '@tanstack/react-router';
import { ResetPassword } from '../Pages/ResetPassword';

export const Route = createFileRoute('/reset-password')({
  // Written out so that a WorkOS build drops the page and what it imports.
  component: import.meta.env.VITE_AUTH === 'better-auth' ? ResetPassword : () => <Navigate to='/login' />,
});
