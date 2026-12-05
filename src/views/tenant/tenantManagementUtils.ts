import {
  TenantDomainStatus,
  type TenantDomainDto,
} from "../../api/services/tenant";

const TURKISH_CHARACTERS: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
};

export function suggestTenantSlug(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .split("")
    .map((character) => TURKISH_CHARACTERS[character] ?? character)
    .join("")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
}

export function isValidTenantSlug(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(value);
}

export function selectRepresentativeDomain(
  domains: TenantDomainDto[],
): TenantDomainDto | undefined {
  return (
    domains.find((domain) => domain.isPrimary) ??
    domains.find((domain) => domain.status === TenantDomainStatus.Verified) ??
    domains[0]
  );
}

export function buildDefaultTenantAddress(
  slug: string,
  domain?: TenantDomainDto,
): string {
  if (domain?.isPrimary && domain.status === TenantDomainStatus.Verified) {
    return domain.hostname;
  }

  const configuredRootDomain = import.meta.env.VITE_TENANT_ROOT_DOMAIN?.trim();
  const browserHostname =
    typeof window === "undefined" ? "localhost" : window.location.hostname;
  const rootDomain = configuredRootDomain || browserHostname;
  return `${slug}.${rootDomain}`;
}

export function buildDefaultTenantUrl(
  slug: string,
  domain?: TenantDomainDto,
): string {
  const address = buildDefaultTenantAddress(slug, domain);
  if (domain?.isPrimary && domain.status === TenantDomainStatus.Verified) {
    return `https://${address}`;
  }

  const protocol =
    typeof window === "undefined" ? "https:" : window.location.protocol;
  const port = typeof window === "undefined" ? "" : window.location.port;
  return `${protocol}//${address}${port ? `:${port}` : ""}`;
}

export function normalizeTenantHostname(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split(/[/:?#]/, 1)[0]
    .replace(/\.+$/, "");
}

export function isValidTenantHostname(value: string): boolean {
  return (
    value.length <= 253 &&
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
      value,
    )
  );
}
