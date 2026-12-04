import { Dispatcher, ProxyAgent, getGlobalDispatcher, setGlobalDispatcher } from "undici";

/**
 * Polymarket evaluates its geoblock against the IP that calls its APIs. The web server runs close to US
 * visitors, so Polymarket calls (and only those) leave through a dedicated egress proxy in a permitted
 * region. User eligibility is still enforced separately by the signed edge location (see policy.ts).
 */
const PROXIED_HOST = /(^|\.)polymarket\.com$/i;

export function routesThroughTradingEgress(origin: string | URL | undefined | null): boolean {
  if (!origin) return false;
  try {
    return PROXIED_HOST.test(new URL(String(origin)).hostname);
  } catch {
    return false;
  }
}

class TradingEgressDispatcher extends Dispatcher {
  constructor(private readonly direct: Dispatcher, private readonly proxy: Dispatcher) {
    super();
  }

  dispatch(options: Dispatcher.DispatchOptions, handler: Dispatcher.DispatchHandlers): boolean {
    return (routesThroughTradingEgress(options.origin) ? this.proxy : this.direct).dispatch(options, handler);
  }

  async close(): Promise<void> {
    await Promise.all([this.direct.close(), this.proxy.close()]);
  }

  async destroy(): Promise<void> {
    await Promise.all([this.direct.destroy(), this.proxy.destroy()]);
  }
}

let installed = false;

/** Install once per server process. Without TRADING_EGRESS_PROXY_URL every request stays direct. */
export function installTradingEgress(env: NodeJS.ProcessEnv = process.env): boolean {
  if (installed) return true;
  const uri = env.TRADING_EGRESS_PROXY_URL?.trim();
  if (!uri) return false;
  const parsed = new URL(uri);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("TRADING_EGRESS_PROXY_URL must be an http(s) proxy URL");
  const token = parsed.username ? `Basic ${Buffer.from(`${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`).toString("base64")}` : undefined;
  parsed.username = "";
  parsed.password = "";
  const proxy = new ProxyAgent({
    uri: parsed.toString(),
    ...(token ? { token } : {}),
    connectTimeout: 8_000,
    keepAliveTimeout: 10_000,
    keepAliveMaxTimeout: 30_000,
    pipelining: 1,
  });
  setGlobalDispatcher(new TradingEgressDispatcher(getGlobalDispatcher(), proxy));
  installed = true;
  console.info("[trading] Polymarket egress dispatcher configured", { proxyHost: parsed.host });
  return true;
}
