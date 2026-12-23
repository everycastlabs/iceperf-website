import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Layout } from '../layout/Layout'
import { ProviderTitleAndBlurb } from '../components/ProviderTitleAndBlurb';
import { FeaturesTable } from '../components/FeaturesTable';
import { ListGroup } from '../components/ListGroup';
import { ListGroupItem } from '../components/ListGroupItem';
import { Typography } from '../components/Typography';
import { ButtonLink } from '../components/ButtonLink';
import { TimeRangeToggle } from '../components/TimeRangeToggle';
import { ProtocolTrendChart } from '../components/ProtocolTrendChart';
import { Skeleton } from '../components/Skeleton';
import TrendingUp from '../icons/TrendingUp';
import TrendingDown from '../icons/TrendingDown';
import { explanations, getProviderIdFromName, providersList, TIME_RANGES } from '../constants';
import { fixedDecimals } from '../util/maths';
import { formatTimestamp } from '../util/dates';

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useUserContext } from '../contexts/userContext';
import { apiFetch } from '../util/api';
import { providerPath, runPath } from '../util/apiPaths';
import { initialData } from '../util/initialData';

// Stable reference so the throughput useMemos below don't see a "changed"
// dependency on every render while queryData is still loading.
const EMPTY_ARRAY = [];

// Turns one throughput test-run entry (elapsed-ms xAxis + per-protocol arrays)
// into recharts-ready points. Each entry is one hourly test run, not a date range.
function buildThroughputSeries(item, instantItem) {
  if (!item?.xAxis?.length) {
    return [];
  }

  const { udp, tcp, tls, xAxis } = item;
  const { udp: instantUdp, tcp: instantTcp, tls: instantTls } = instantItem ?? {};

  return xAxis.map((k, i) => {
    const d = { name: k };
    if (udp?.length) d.udp = udp[i];
    if (tcp?.length) d.tcp = tcp[i];
    if (tls?.length) d.tls = tls[i];
    if (instantUdp?.length) d.instantUdp = instantUdp[i];
    if (instantTcp?.length) d.instantTcp = instantTcp[i];
    if (instantTls?.length) d.instantTls = instantTls[i];
    return d;
  });
}

function hasCompleteThroughputData(item, instantItem, providerConstants) {
  const needed = providerConstants?.throughputFields ?? [];
  const hasProtocol = (protocol, source) => !needed.includes(protocol) || !!source?.[protocol]?.length;
  return ['udp', 'tcp', 'tls'].every((protocol) => hasProtocol(protocol, item) && hasProtocol(protocol, instantItem));
}

// Picks the most recent run with data for every protocol this provider tests
// -- the same "latest complete run" default the throughput chart always used.
function findDefaultThroughputIndex(throughputList, instantList, providerConstants) {
  for (let i = (throughputList?.length ?? 0) - 1; i >= 0; i--) {
    if (throughputList[i]?.xAxis?.length && hasCompleteThroughputData(throughputList[i], instantList?.[i], providerConstants)) {
      return i;
    }
  }
  return throughputList?.length ? throughputList.length - 1 : -1;
}

// Filters each protocol's trend points down to the selected window, leaving
// the server-computed stat value/offsetFromBestPercent untouched so the
// range toggle only affects trend visualization, never the "best" ranking.
function windowTrends(avgData, rangeHours) {
  if (!avgData) {
    return avgData;
  }

  const cutoff = Date.now() - rangeHours * 60 * 60 * 1000;
  const filterTrend = (trend) => trend?.filter((point) => new Date(point.name).getTime() >= cutoff);

  const windowed = {};
  for (const testName in avgData) {
    const testData = avgData[testName];
    if (testData && 'trend' in testData) {
      windowed[testName] = { ...testData, trend: filterTrend(testData.trend) };
    } else if (testData && 'value' in testData) {
      // Flat min/max marker fields (e.g. minApiResponseTime) never carry a trend.
      windowed[testName] = testData;
    } else {
      windowed[testName] = {};
      for (const protocol in testData) {
        windowed[testName][protocol] = { ...testData[protocol], trend: filterTrend(testData[protocol]?.trend) };
      }
    }
  }
  return windowed;
}


// Rearranges the API's answer into what the page draws.
function shapeProvider(postsResp, { id, isOSSProject, isPrivate }) {
  if (!postsResp?.day7data) {
    return null;
  }

  let avgData = postsResp?.providerData?.[id]?.data;
  if (isOSSProject) {
    avgData = postsResp?.ossData?.[id]?.data;
  } else if (isPrivate) {
    avgData = postsResp?.privateData?.data;
  }

  for (const testName in avgData) {
    if (testName === 'throughput' || testName === 'instantThroughput') continue;

    if (testName === 'avgApiResponseTime') {
      if (postsResp.day7data[testName]) {
        avgData[testName].trend = [];
        postsResp.day7data[testName].x?.forEach((date, i) => {
          avgData[testName].trend.push({
            name: date,
            value: postsResp.day7data[testName].y?.[i],
          });
        });
      }
    }

    for (const protocol in avgData[testName]) {
      if (postsResp.day7data?.[testName]?.[protocol]) {
        avgData[testName][protocol].trend = [];
        postsResp.day7data[testName][protocol].x?.forEach((date, i) => {
          avgData[testName][protocol].trend.push({
            name: date,
            value: postsResp.day7data[testName][protocol].y?.[i],
          });
        });
      }
    }
  }
  return {
    data: avgData,
    throughput: postsResp.day7data.throughput ?? [],
    instantThroughput: postsResp.day7data.instantThroughput ?? [],
  };
}

function DataCard({ title = '', keyName = '', data = null, test = '', rawData = null, protocol = '' }) {

  // One number for a test without protocols, or one per protocol.
  const extreme = (end) => {
    const values = rawData[explanations[test][end]?.field];
    return (protocol ? values?.[protocol] : values)?.value;
  };
  const min = extreme('min');
  const max = extreme('max');
  const range = min != null && max != null
    ? `min ${Math.round(min)} · max ${Math.round(max)} ${explanations[test].measure}`
    : '';

  // console.log(test, data.trend);

  return (
    <div key={keyName} className='flex flex-col bg-white border shadow-sm rounded-xl dark:bg-neutral-800 dark:border-neutral-700'>
      <div className='p-4 md:p-5'>
        <div className='flex items-center gap-x-2'>
          <p className='text-xs tracking-wide text-gray-500 dark:text-neutral-500'>
            <span className='uppercase'>{title}</span> {range}
          </p>
          {/* <div className='hs-tooltip'>
            <div className='hs-tooltip-toggle'>
              <svg className='flex-shrink-0 size-4 text-gray-500 dark:text-neutral-500' xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='12' cy='12' r='10'/><path d='M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3'/><path d='M12 17h.01'/></svg>
              <span className='hs-tooltip-content hs-tooltip-shown:opacity-100 hs-tooltip-shown:visible opacity-0 transition-opacity inline-block absolute invisible z-10 py-1 px-2 bg-gray-900 text-xs font-medium text-white rounded shadow-sm dark:bg-neutral-700' role='tooltip'>
                {explanations[test].description}
              </span>
            </div>
          </div> */}
        </div>

        <div className='mt-1 flex items-center gap-x-2'>
          <h3 className='text-xl sm:text-2xl font-medium text-gray-800 dark:text-neutral-200'>
            {data.value ? `${fixedDecimals(data.value, 1)} ${explanations[test].measure}` : 'N/A'}
          </h3>
          {!!data.offsetFromBestPercent && (
            <span className='flex items-center gap-x-1 text-redBad dark:text-redBad-dark leading-8'>
              {data.offsetFromBestPercent > 0 ?
                <TrendingUp /> : <TrendingDown />
              }
              <span className='inline-block text-xs'>
                {data.offsetFromBestPercent > 0 && '+'}
                {Math.ceil(data.offsetFromBestPercent)}%
              </span>
            </span>
          )}
          {data.offsetFromBestPercent === 0 && (
            <span className='flex items-center gap-x-1 text-greenGood dark:text-greenGood-dark text-xs leading-8'>
              Best
            </span>
          )}
        </div>

        {!!data.trend?.length && (
          <div className='mt-4 w-full h-36'>
            <ResponsiveContainer width='100%' height='100%'>
              <LineChart
                data={data.trend}
                margin={{
                  top: 5,
                  right: 5,
                  left: 5,
                  bottom: 5,
                }}
              >
                <CartesianGrid strokeDasharray='3 3' />
                <XAxis dataKey='name' type='category' hide={true} />
                <YAxis unit={explanations[test].measure} width={80} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => `${fixedDecimals(value, 1)}`}/>
                {/* {test === 'avgApiResponseTime' ? (
                  <>
                    <Line type='linear' connectNulls dataKey='noNode' stroke='rgb(33,67,107)' dot={false} strokeWidth={2} />
                    <Line type='linear' connectNulls dataKey='1' stroke='red' dot={false} strokeWidth={1} />
                    <Line type='linear' connectNulls dataKey='2' stroke='green' dot={false} strokeWidth={1} />
                    <Line type='linear' connectNulls dataKey='3' stroke='yellow' dot={false} strokeWidth={1} />
                    <Line type='linear' connectNulls dataKey='4' stroke='pink' dot={false} strokeWidth={1} />
                    <Line type='linear' connectNulls dataKey='5' stroke='orange' dot={false} strokeWidth={1} />
                    <Line type='linear' connectNulls dataKey='6' stroke='purple' dot={false} strokeWidth={1} />
                  </>
                ) : ( */}
                  <Line type='linear' connectNulls dataKey='value' stroke='rgb(33,67,107)' dot={false} strokeWidth={1} />
                {/* )} */}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )
}

DataCard.propTypes = {
  title: PropTypes.string,
  data: PropTypes.object,
  rawData: PropTypes.object,
  test: PropTypes.string,
  keyName: PropTypes.string,
  protocol: PropTypes.string,
};

export function Provider({ isOSSProject = false, isPrivate = false }) {
  const { name } = useParams({ strict: false });
  const id = isPrivate ? 'your-network' : getProviderIdFromName(name);
  const [rangeHours, setRangeHours] = useState(TIME_RANGES[TIME_RANGES.length - 1].hours);
  const [selectedRun, setSelectedRun] = useState(null);

  const { user, getAccessToken } = useUserContext();

  // A manually picked throughput run belongs to whichever provider was showing
  // when it was picked -- reset it when navigating to a different provider page.
  useEffect(() => {
    setSelectedRun(null);
  }, [id]);

  const seed = useMemo(() => {
    const found = !isPrivate && !user?.accessToken && initialData(providerPath(id));
    return found
      ? { initialData: shapeProvider(found.data, { id, isOSSProject, isPrivate }), initialDataUpdatedAt: found.fetchedAt }
      : {};
  }, [id, isOSSProject, isPrivate, user?.accessToken]);

  const { data: queryData, error, isLoading } = useQuery({
    queryKey: ['provider', id, isPrivate, !!user?.accessToken],
    queryFn: async () => {
      let resp;
      if (isPrivate) {
        resp = await apiFetch(providerPath('private'), getAccessToken);
      } else {
        resp = await fetch(`${import.meta.env.VITE_API_BASE_URI}${providerPath(id)}`);
      }
      if (!resp?.ok) {
        throw new Error('Not ok response');
      }

      return shapeProvider(await resp.json(), { id, isOSSProject, isPrivate });
    },
    // Signed out results arrive with the page, and stay up while a signed in
    // user's are fetched.
    ...seed,
    // The API recalculates every 5 minutes, so what came with the page is current.
    staleTime: 60_000,
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === id ? previous : undefined),
  });

  useEffect(() => {
    if (error) {
      console.error('Error fetching data');
    }
  }, [error]);

  const rawData = queryData?.data;
  const throughputList = queryData?.throughput ?? EMPTY_ARRAY;
  const instantThroughputList = queryData?.instantThroughput ?? EMPTY_ARRAY;
  const data = useMemo(() => windowTrends(rawData, rangeHours), [rawData, rangeHours]);

  const throughputOptions = useMemo(() => (
    throughputList
      .map((item) => {
        const protocols = item.protocols ?? ['udp', 'tcp', 'tls'].filter((protocol) => item[protocol]?.length);
        return {
          date: item.date,
          label: `${formatTimestamp(item.date)} (${protocols.map((p) => p.toUpperCase()).join(', ')})`,
        };
      })
      .reverse()
  ), [throughputList]);

  // The list arrives with the series of one run, the one to open on.
  const defaultIndex = useMemo(
    () => findDefaultThroughputIndex(throughputList, instantThroughputList, providersList[id]),
    [throughputList, instantThroughputList, id],
  );
  const effectiveRun = selectedRun ?? throughputList[defaultIndex]?.date;
  const listedIndex = throughputList.findIndex((item) => item.date === effectiveRun);
  const isListed = !!throughputList[listedIndex]?.xAxis;

  const { data: fetchedRun } = useQuery({
    queryKey: ['run', id, effectiveRun],
    queryFn: async () => {
      const path = runPath(isPrivate ? 'private' : id, effectiveRun);
      const resp = isPrivate
        ? await apiFetch(path, getAccessToken)
        : await fetch(`${import.meta.env.VITE_API_BASE_URI}${path}`);
      if (!resp.ok) {
        throw new Error('Not ok response');
      }
      return resp.json();
    },
    enabled: !!effectiveRun && !isListed,
    staleTime: Infinity,
    // Keep the last chart up while the next one loads.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === id ? previous : undefined),
  });

  const dataSeries = useMemo(
    () => (isListed
      ? buildThroughputSeries(throughputList[listedIndex], instantThroughputList[listedIndex])
      : buildThroughputSeries(fetchedRun?.throughput, fetchedRun?.instantThroughput)),
    [isListed, listedIndex, throughputList, instantThroughputList, fetchedRun],
  );

  if (isLoading) {
    return (
      <Layout>
        <div className='grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6'>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className='flex flex-col bg-white border shadow-sm rounded-xl dark:bg-neutral-800 dark:border-neutral-700 p-4 md:p-5'>
              <Skeleton className='h-3 w-1/3' />
              <Skeleton className='mt-3 h-6 w-1/2' />
              <Skeleton className='mt-4 h-24 w-full rounded-lg' />
            </div>
          ))}
        </div>
      </Layout>
    );
  }

  if (!rawData) {
    return (
      <Layout>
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
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Grid */}
      <ProviderTitleAndBlurb provider={id} />
      <FeaturesTable provider={id} />

      <div className='mt-6 flex flex-wrap items-center justify-between gap-4'>
        <Typography style='h4' className='my-0'>Trend range</Typography>
        <TimeRangeToggle value={rangeHours} onChange={setRangeHours} />
      </div>

      {Object.keys(explanations).map((test) => {
        if ((id === 'google' && test !== 'avgStunCandidate') || test === 'throughput') {
          return null;
        }
        const columns = explanations[test]?.columns ?? [];
        const isMultiProtocol = test !== 'avgApiResponseTime' && columns.length > 1;
        return (
          <div key={test} className='mt-10'>
            <div>
              <h3 className='text-2xl dark:text-white'>{explanations[test]?.title}</h3>
              <p className='dark:text-white'><small>{explanations[test]?.description}</small></p>
            </div>
            <div className='grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6'>
              {test === 'avgApiResponseTime' ? (
                <DataCard key={test} title="" data={data[test]} test={test} rawData={data} />
              ) : Object.keys(data[test]).map((protocol) => {
                // Card
                return <DataCard key={protocol} title={protocol} data={data[test][protocol]} protocol={protocol} rawData={data} test={test} />
                // End Card
              })}
            </div>
            {isMultiProtocol && (
              <ProtocolTrendChart
                title={`${explanations[test]?.title} - protocol comparison`}
                measure={explanations[test]?.measure}
                columns={columns}
                data={data[test]}
              />
            )}
          </div>
        )
      })}

      <div className='mt-20 w-full'>
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <h3 className='text-2xl dark:text-white'>Throughput during a single test</h3>
          {throughputOptions.length > 1 && (
            <select
              className='rounded-lg border-gray-200 text-sm focus:border-ipblue-900 focus:ring-ipblue-900 dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-400'
              value={effectiveRun}
              onChange={(ev) => setSelectedRun(ev.target.value)}
            >
              {throughputOptions.map(({ date, label }) => (
                <option key={date} value={date}>{label}</option>
              ))}
            </select>
          )}
        </div>
        <div className='mt-4 w-full h-96'>
          {!!dataSeries.length && (
            <ResponsiveContainer width='100%' height='100%'>
              <LineChart
                data={dataSeries}
                margin={{
                  top: 5,
                  right: 30,
                  left: 20,
                  bottom: 5,
                }}
              >
                <CartesianGrid strokeDasharray='3 3' />
                <XAxis dataKey='name' type='number' interval='preserveStartEnd' tickFormatter={(value) => fixedDecimals(value / 1000, 1)} unit='s' />
                <YAxis unit=' Mbit/s' width={90}/>
                <Tooltip labelFormatter={(value) => fixedDecimals(value / 1000, 1)} formatter={(value) => `${fixedDecimals(value, 2)} Mbit/s`}/>
                <Legend verticalAlign='top' />
                <Line type='linear' dataKey='udp' stroke='rgb(33,67,107)' dot={false} connectNulls strokeWidth={3} />
                <Line type='linear' dataKey='tcp' stroke='rgb(97,156,220)' dot={false} connectNulls strokeWidth={3} />
                <Line type='linear' dataKey='tls' stroke='rgb(14,30,47)' dot={false} connectNulls strokeWidth={3} />

                <Line type='linear' dataKey='instantUdp' stroke='rgb(33,67,107)' dot={false} connectNulls strokeWidth={1} />
                <Line type='linear' dataKey='instantTcp' stroke='rgb(97,156,220)' dot={false} connectNulls strokeWidth={1} />
                <Line type='linear' dataKey='instantTls' stroke='rgb(14,30,47)' dot={false} connectNulls strokeWidth={1} />

              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

    </Layout>
  )
}

Provider.propTypes = {
  isOSSProject: PropTypes.bool,
  isPrivate: PropTypes.bool,
};
