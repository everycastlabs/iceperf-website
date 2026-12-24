import { useQuery } from '@tanstack/react-query';

import { TableCard } from './TableCard';

const columns = ['udp', 'tcp', 'tls'];

const metrics = [
  {
    key: 'connectedPercent',
    title: 'TURN to TURN: Connections Made',
    description: 'How often two peers that both relay through the same provider managed to connect, over the last 7 days',
    measure: '%',
  },
  {
    key: 'timeToConnected',
    title: 'TURN to TURN: Time to Connected State',
    description: 'The typical time to connect when both peers relay through the same provider',
    measure: 'ms',
  },
  {
    key: 'latency',
    title: 'TURN to TURN: Latency',
    description: 'The typical time to the first byte when the data passes through the provider twice',
    measure: 'ms',
  },
  {
    key: 'throughput',
    title: 'TURN to TURN: Throughput',
    description: 'The typical rate when both peers relay through the same provider, in megabits per second',
    measure: 'Mbit/s',
  },
];

// Results for tests where both peers go through the TURN server. Kept apart
// from the other tables, and shown only once there is something to show.
export function TurnToTurn() {
  const { data } = useQuery({
    queryKey: ['turn-to-turn'],
    queryFn: async () => {
      const resp = await fetch(`${import.meta.env.VITE_API_BASE_URI}/api/turn-to-turn`);
      return resp.ok ? resp.json() : {};
    },
  });

  const providers = Object.keys(data ?? {});

  return metrics.map(({ key, title, description, measure }) => {
    const has = (provider) => columns.some((protocol) => (data[provider][protocol]?.[key] ?? null) !== null);
    const rows = providers.filter(has);
    if (!rows.length) {
      return null;
    }

    const providerData = Object.fromEntries(rows.map((provider) => [
      provider,
      Object.fromEntries(columns.map((protocol) => [protocol, { value: data[provider][protocol]?.[key] ?? null }])),
    ]));

    return (
      <TableCard
        key={key}
        field={`turnToTurn-${key}`}
        title={title}
        description={description}
        measure={measure}
        columns={columns}
        providerData={providerData}
      />
    );
  });
}
