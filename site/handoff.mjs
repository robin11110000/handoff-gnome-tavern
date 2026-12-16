export const chainId = 'onyx-1';
export const rpc = 'https://rpc.onyx.testnets.gno.land:443';
export const packagePath = 'gno.land/r/g1jdktzwfx2v3ldtrvszvsedsnyv6eadwlkjpg6u/handoff/v1';
export const realmUrl = `https://onyx.testnets.gno.land/${packagePath.slice('gno.land/'.length)}`;
export const itemId = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
export const itemName = /^[A-Za-z0-9-](?:[A-Za-z0-9 -]{0,46}[A-Za-z0-9-])?$/;
export const address = /^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$/;
