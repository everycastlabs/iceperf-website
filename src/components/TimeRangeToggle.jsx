import PropTypes from 'prop-types';
import { twMerge } from 'tailwind-merge';
import { TIME_RANGES } from '../constants';

export const TimeRangeToggle = ({ value, onChange, className = '' }) => (
  <div className={twMerge('inline-flex rounded-lg border border-gray-200 p-1 dark:border-neutral-700', className)}>
    {TIME_RANGES.map(({ label, hours }) => (
      <button
        key={hours}
        type='button'
        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
          value === hours
            ? 'bg-ipblue-900 text-white'
            : 'text-gray-600 hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-neutral-700'
        }`}
        onClick={() => onChange(hours)}
      >
        {label}
      </button>
    ))}
  </div>
);

TimeRangeToggle.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  className: PropTypes.string,
};
