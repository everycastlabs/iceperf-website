import { useState } from 'react';

import { Button } from '../components/Button';
import { ButtonLink } from '../components/ButtonLink';
import { Input } from '../components/Input';
import { Layout } from '../layout/Layout';
import { Typography } from '../components/Typography';
import { authClient } from '../auth/client';

export function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(token ? '' : 'This link has expired or has already been used.');
  const [done, setDone] = useState(false);

  const submit = async (ev) => {
    ev.preventDefault();
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      setError(error.message);
    } else {
      setError('');
      setDone(true);
    }
  };

  return (
    <Layout>
      <div className='mx-auto max-w-sm text-center'>
        <Typography style='h3'>Choose a new password</Typography>
        {done ? (
          <>
            <Typography style='body'>Your password has been changed.</Typography>
            <ButtonLink className='mt-4' label='Sign in' to='/login' />
          </>
        ) : token && (
          <form className='mt-6 space-y-3 text-left' onSubmit={submit}>
            <Input id='new-password' type='password' label='New password (10 characters or more)' placeholder='New password' autoComplete='new-password' required value={password} onChange={(ev) => setPassword(ev.target.value)} />
            <Button type='submit' highlight className='w-full h-11'>Change password</Button>
          </form>
        )}
        {error && <p className='mt-4 text-sm text-redBad'>{error}</p>}
      </div>
    </Layout>
  );
}
