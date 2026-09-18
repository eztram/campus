import { useEffect, useState } from 'react'

export function millisecondsUntilNextMinute(now = Date.now()) {
  return 60_000 - (now % 60_000)
}

export function useMinuteNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timer
    const update = () => {
      setNow(new Date())
      timer = setTimeout(update, millisecondsUntilNextMinute())
    }
    timer = setTimeout(update, millisecondsUntilNextMinute())
    return () => clearTimeout(timer)
  }, [])

  return now
}
