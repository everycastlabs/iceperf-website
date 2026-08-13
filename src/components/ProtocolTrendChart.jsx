import PropTypes from 'prop-types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fixedDecimals } from '../util/maths';

const PROTOCOL_COLOURS = {
  udp: 'rgb(33,67,107)',
  tcp: 'rgb(97,156,220)',
  tls: 'rgb(14,30,47)',
};

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// Combines each protocol's separate {name, value} trend into one series of
// {name, udp, tcp, tls} points so protocols can be overlaid on shared axes.
function mergeProtocolTrends(data, columns) {
  const byTimestamp = {};
  columns.forEach((protocol) => {
    data?.[protocol]?.trend?.forEach(({ name, value }) => {
      byTimestamp[name] = { ...byTimestamp[name], name, [protocol]: value };
    });
  });
  return Object.values(byTimestamp).sort((a, b) => new Date(a.name) - new Date(b.name));
}

export function ProtocolTrendChart({ title = '', measure = '', columns = [], data = null }) {
  const series = mergeProtocolTrends(data, columns);

  if (!series.length) {
    return null;
  }

  return (
    <div className='mt-4 flex flex-col bg-white border shadow-sm rounded-xl dark:bg-neutral-800 dark:border-neutral-700'>
      <div className='p-4 md:p-5'>
        <p className='text-xs uppercase tracking-wide text-gray-500 dark:text-neutral-500'>
          {title}
        </p>
        <div className='mt-2 w-full h-72'>
          <ResponsiveContainer width='100%' height='100%'>
            <LineChart data={series} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray='3 3' />
              <XAxis dataKey='name' tickFormatter={formatTimestamp} tick={{ fontSize: 11 }} minTickGap={40} />
              <YAxis unit={measure} tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={formatTimestamp}
                formatter={(value) => `${fixedDecimals(value, 1)} ${measure}`}
                contentStyle={{ backgroundColor: 'rgba(17,24,39,0.92)', border: 'none', borderRadius: 8 }}
                labelStyle={{ color: '#e5e7eb' }}
                itemStyle={{ color: '#e5e7eb' }}
              />
              <Legend
                verticalAlign='top'
                formatter={(value) => <span className='text-gray-700 dark:text-neutral-300'>{value}</span>}
              />
              {columns.map((protocol) => (
                <Line
                  key={protocol}
                  type='linear'
                  connectNulls
                  dataKey={protocol}
                  name={protocol.toUpperCase()}
                  stroke={PROTOCOL_COLOURS[protocol]}
                  dot={false}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

ProtocolTrendChart.propTypes = {
  title: PropTypes.string,
  measure: PropTypes.string,
  columns: PropTypes.array,
  data: PropTypes.object,
};
