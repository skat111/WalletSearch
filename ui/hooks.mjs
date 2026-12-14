import { useEffect, useState } from 'react';
import { useStdout } from 'ink';

export function useTerminalSize(override) {
  const { stdout } = useStdout();
  const read = () => ({
    columns: override?.columns ?? (stdout?.columns || 100),
    rows: override?.rows ?? (stdout?.rows || 30),
  });
  const [size, setSize] = useState(read);

  useEffect(() => {
    if (override || !stdout?.on) return undefined;
    const onChange = () => setSize({
      columns: stdout.columns || 100,
      rows: stdout.rows || 30,
    });
    stdout.on('resize', onChange);
    return () => stdout.off('resize', onChange);
  }, [stdout, override]);

  return size;
}

export function useTick(intervalMs = 100) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return tick;
}
