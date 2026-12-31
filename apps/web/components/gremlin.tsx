type Props = {
  className?: string;
  mood?: 'happy' | 'sleepy' | 'wild';
  color?: string;
  size?: number;
};
export function Gremlin({ className = '', mood = 'happy', color = '#c3df68', size = 80 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 41 5 21l23 9M77 30l18-9-11 23"
        fill={color}
        stroke="#29372d"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="m30 27 6-12 10 11 8-13 9 15c15 3 24 16 24 33v14H75v13H63V77H39v11H26V75H13V59c0-17 7-26 17-32Z"
        fill={color}
        stroke="#29372d"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {mood === 'sleepy' ? (
        <path d="m31 49 10 3m17 0 10-3" stroke="#29372d" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <>
          <rect x="29" y="40" width="17" height="20" rx="7" fill="#f8fae9" />
          <rect x="55" y="40" width="17" height="20" rx="7" fill="#f8fae9" />
          <rect
            x={mood === 'wild' ? '31' : '36'}
            y="45"
            width="7"
            height="10"
            rx="3"
            fill="#29372d"
          />
          <rect x="59" y="45" width="7" height="10" rx="3" fill="#29372d" />
        </>
      )}
      <path
        d={mood === 'wild' ? 'M39 66h23l-6 8H46l-7-8Z' : 'M42 66q9 9 18-1'}
        fill={mood === 'wild' ? '#29372d' : 'none'}
        stroke="#29372d"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M21 64h6m48-1h5" stroke="#84a246" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
