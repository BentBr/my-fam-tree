//! The frontend nginx config knows every client-rendered route.
//!
//! `.docker/fe/nginx.conf` answers a known app route with the SPA shell
//! and everything else with a 404. A route added to
//! `fe/src/router/index.ts` but not to the nginx `$spa_route` map would
//! work in development and 404 on a direct load in production, so the two
//! lists must name the same routes.

use std::collections::BTreeSet;

use crate::violation::Violation;

const ROUTER: &str = "fe/src/router/index.ts";
const NGINX: &str = ".docker/fe/nginx.conf";

/// Public pages: prerendered and served by their own nginx locations, so
/// they are not part of the `$spa_route` map.
pub const PRERENDERED: [&str; 3] = ["", "/imprint", "/data-policy"];

const ROUTER_PREFIX: &str = "path: `/${LANG}";
const NGINX_PREFIX: &str = "~^/(?:(?:en|de)/)?";
const NGINX_SUFFIX: &str = "/?$ 1;";

/// Locale-agnostic suffix of every route record in the router source:
/// the record for the tree page yields `/tree`, the locale root yields an
/// empty string.
#[must_use]
pub fn router_routes(source: &str) -> Vec<String> {
    source
        .lines()
        .filter_map(|line| line.split_once(ROUTER_PREFIX))
        .filter_map(|(_, rest)| rest.split_once('`'))
        .map(|(suffix, _)| suffix.to_owned())
        .collect()
}

/// Routes of the `$spa_route` map in the nginx config, in the router's
/// form (`~^/(?:(?:en|de)/)?admin/audit/?$ 1;` → `/admin/audit`).
#[must_use]
pub fn nginx_spa_routes(config: &str) -> Vec<String> {
    config
        .lines()
        .filter_map(|line| line.trim().strip_prefix(NGINX_PREFIX))
        .filter_map(|rest| rest.strip_suffix(NGINX_SUFFIX))
        .map(|route| format!("/{route}"))
        .collect()
}

/// Every non-prerendered router route is in the nginx map, and the map
/// names no route the router does not have.
#[must_use]
pub fn check_spa_routes(router_source: &str, nginx_config: &str) -> Vec<Violation> {
    let router: BTreeSet<String> = router_routes(router_source)
        .into_iter()
        .filter(|route| !PRERENDERED.contains(&route.as_str()))
        .collect();
    let nginx: BTreeSet<String> = nginx_spa_routes(nginx_config).into_iter().collect();
    if router.is_empty() {
        return vec![Violation::new(ROUTER, "no routes found (router layout changed?)")];
    }
    let missing = router.difference(&nginx).map(|route| {
        Violation::new(
            NGINX,
            format!("route `{route}` from {ROUTER} is missing in the `$spa_route` map: it would 404 in production"),
        )
    });
    let stale = nginx.difference(&router).map(|route| {
        Violation::new(
            NGINX,
            format!("`$spa_route` lists `{route}`, which is not a route in {ROUTER}"),
        )
    });
    missing.chain(stale).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROUTER_SRC: &str = "
const routes = [
    {
        path: `/${LANG}`,
        name: 'home',
    },
    { path: `/${LANG}/imprint`, name: 'imprint' },
    {
        path: `/${LANG}/tree`,
    },
    {
        path: `/${LANG}/admin/audit`,
    },
    { path: '/:pathMatch(.*)*', name: 'locale-normalizer' },
]";

    const NGINX_OK: &str = "
map $uri $spa_route {
    default 0;
    ~^/(?:(?:en|de)/)?tree/?$ 1;
    ~^/(?:(?:en|de)/)?admin/audit/?$ 1;
}";

    #[test]
    fn reads_locale_agnostic_suffixes_from_the_router() {
        assert_eq!(
            router_routes(ROUTER_SRC),
            ["", "/imprint", "/tree", "/admin/audit"],
            "catch-all is skipped"
        );
    }

    #[test]
    fn reads_routes_from_the_nginx_map() {
        assert_eq!(
            nginx_spa_routes(NGINX_OK),
            ["/tree", "/admin/audit"],
            "default line is skipped"
        );
    }

    #[test]
    fn matching_lists_pass_and_prerendered_pages_are_exempt() {
        assert!(
            check_spa_routes(ROUTER_SRC, NGINX_OK).is_empty(),
            "home and imprint need no map entry"
        );
    }

    #[test]
    fn a_route_missing_in_nginx_is_reported() {
        let nginx = NGINX_OK.replace("    ~^/(?:(?:en|de)/)?admin/audit/?$ 1;\n", "");
        let v = check_spa_routes(ROUTER_SRC, &nginx);
        assert_eq!(v.len(), 1, "one missing route");
        assert!(
            v.iter().all(|x| x.detail.contains("`/admin/audit`") && x.detail.contains("404")),
            "names it"
        );
    }

    #[test]
    fn a_stale_nginx_route_is_reported() {
        let nginx = NGINX_OK.replace("default 0;", "default 0;\n    ~^/(?:(?:en|de)/)?gone/?$ 1;");
        let v = check_spa_routes(ROUTER_SRC, &nginx);
        assert_eq!(v.len(), 1, "one stale route");
        assert!(v.iter().all(|x| x.detail.contains("`/gone`")), "names it");
    }

    #[test]
    fn an_unreadable_router_is_reported_instead_of_passing() {
        let v = check_spa_routes("", NGINX_OK);
        assert_eq!(v.len(), 1, "empty router source must not pass silently");
    }
}
