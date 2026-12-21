import { useEffect, useState } from "react";

/**
 * Key that changes when the route is hidden. Cache Components keeps it alive in a hidden
 * <Activity>, which unmounts effects: remounting the content empties its fields and errors.
 */
export function useRemountOnHide(): number {
  const [key, setKey] = useState(0);
  useEffect(() => () => setKey((k) => k + 1), []);
  return key;
}
