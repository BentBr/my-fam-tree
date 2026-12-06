//! nginx serves the SPA shell for exactly the routes the router has.

use std::fs;

use my_fam_tree_arch_tests::fe_routes::check_spa_routes;
use my_fam_tree_arch_tests::repo;
use my_fam_tree_arch_tests::violation::report;

#[test]
fn nginx_spa_routes_match_the_router() {
    let router =
        fs::read_to_string(repo::root().join("fe/src/router/index.ts")).unwrap_or_default();
    let nginx = fs::read_to_string(repo::root().join(".docker/fe/nginx.conf")).unwrap_or_default();
    let violations = check_spa_routes(&router, &nginx);
    assert!(violations.is_empty(), "router and nginx disagree:\n{}", report(&violations));
}
