import { createFileRoute } from '@tanstack/react-router';
import { ResetPassword } from '../Pages/ResetPassword';

export const Route = createFileRoute('/reset-password')({
  component: ResetPassword,
});
