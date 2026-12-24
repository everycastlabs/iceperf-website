import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '../components/Button';
import { ListGroupItem } from '../components/ListGroupItem';
import { Typography } from '../components/Typography';
import { authClient } from './client';

// The settings section for adding and removing passkeys.
export function Passkeys() {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { data: passkeys = [] } = useQuery({
    queryKey: ['passkeys'],
    queryFn: async () => (await authClient.passkey.listUserPasskeys()).data ?? [],
  });

  const change = async (action, failed) => {
    setBusy(true);
    setError('');
    const result = await action();
    if (result?.error) {
      setError(failed);
    }
    await queryClient.invalidateQueries({ queryKey: ['passkeys'] });
    setBusy(false);
  };

  return (
    <ListGroupItem className='py-6' title='Passkeys'>
      <div className='w-full'>
        <Typography style='body' className='mt-0 text-left text-md'>
          Sign in with your fingerprint, face or security key instead of a password.
        </Typography>
        {passkeys.map((passkey) => (
          <div key={passkey.id} className='mt-3 flex items-center justify-between gap-3'>
            <span>{passkey.name || 'Passkey'}, added {new Date(passkey.createdAt).toLocaleDateString()}</span>
            <Button
              disabled={busy}
              onClick={() => change(() => authClient.passkey.deletePasskey({ id: passkey.id }), 'That passkey could not be removed.')}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          className='mt-4'
          disabled={busy}
          onClick={() => change(
            () => authClient.passkey.addPasskey(),
            'No passkey was added. If you signed in a while ago, sign out and in again first.',
          )}
        >
          Add a passkey
        </Button>
        {error && <p className='mt-3 text-sm text-redBad'>{error}</p>}
      </div>
    </ListGroupItem>
  );
}
