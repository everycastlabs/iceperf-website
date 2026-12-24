import { useQuery } from '@tanstack/react-query';
import { PropTypes } from 'prop-types';

import { TableCard } from '../components/TableCard';
import { TurnToTurn } from '../components/TurnToTurn';
import { ListGroup } from '../components/ListGroup';
import { ListGroupItem } from '../components/ListGroupItem';
import { Typography } from '../components/Typography';
import { ButtonLink } from '../components/ButtonLink';
import { Layout } from '../layout/Layout';
import { explanations } from "../constants"

import { useUserContext } from '../contexts/userContext';
import { apiFetch } from '../util/api';

export function Results({ select = 'all' }) {
  const { user, getAccessToken } = useUserContext();

  const { data } = useQuery({
    queryKey: ['results', select, !!user?.accessToken],
    queryFn: async () => {
      const resp = await apiFetch(`/api/results/${select}`, getAccessToken);
      const postsResp = await resp.json();
      // rearrange data this way:
      /*
        {
          avgTurnLatency: {
            cloudflare: {
              udp: 38.1,
              tcp: 35.7,
              tls: 36.4,
            },
            twilio: { ... },
          },
          maxTurnThroughput: {
            cloudflare: {
              udp: 54.4,
              tcp: 35.5,
              tls: 35.3
            },
            twilio: { ... },
          },
          ...
        }
      */
      if (!postsResp?.providerData) {
        return null;
      }

      const providerResults = {};
      Object.keys(explanations).forEach((field) => {
        providerResults[field] = {};
        if (select === 'all' || select === 'private') {
          Object.keys(postsResp.privateData).forEach((provider) => {
            providerResults[field]['your-network'] = postsResp.privateData[provider].data[field];
          });
        }
        if (select === 'all' || select === 'provider') {
          Object.keys(postsResp.providerData).forEach((provider) => {
            providerResults[field][provider] = postsResp.providerData[provider].data[field];
          });
        }
        if (select === 'all' || select === 'ossProject') {
          Object.keys(postsResp.ossData).forEach((provider) => {
            providerResults[field][provider] = postsResp.ossData[provider].data[field];
          });
        }
      });

      return {
        providerData: providerResults,
        privateData: postsResp.privateData,
        bestAndWorst: postsResp.bestAndWorst,
      };
    },
  });

  if (!data?.providerData) {
    return <></>;
  }

  const { providerData, privateData, bestAndWorst } = data;

  return (
    <Layout>
      {!Object.keys(privateData).length && (
        <ListGroup className='max-w-full bg-ipblue-100 px-3 rounded-md'>
          <ListGroupItem className='py-6'>
            <Typography style='h4' className='my-0 w-full text-md sm:text-lg sm:max-w-prose text-left text-ipblue-900'>
              Test your private network with ICEPerf.com
            </Typography>
            <ButtonLink
              className='mx-auto mt-6 md:m-0 md:ml-6 w-full sm:max-w-56 h-10'
              label={user?.hasAccessToPrivateIce ? 'Add Credentials' : 'Get Access'}
              to={user?.hasAccessToPrivateIce ? '/settings' : '/pricing'}
            />
          </ListGroupItem>
        </ListGroup>
      )}

      {Object.keys(explanations).map((field) => {
        const metric = explanations[field];
        return (
          <TableCard
            key={field}
            title={metric.title}
            description={metric.description}
            columns={metric.columns}
            field={field}
            providerData={providerData[field]}
            bestAndWorst={bestAndWorst[field]}
          />
        );
      })}

      {(select === 'all' || select === 'provider') && <TurnToTurn />}
    </Layout>
  );
}

Results.propTypes = {
  select: PropTypes.string,
};
