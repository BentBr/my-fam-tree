//! Wire DTO + label rendering for `GET /api/v1/upcoming`.
//!
//! The projection itself lives in [`my_fam_tree_domain::upcoming`] so the
//! reminder worker can reuse it. This module maps the domain event to the
//! API's `ToSchema` shape. The FE builds the row text in the user's language
//! from `kind`, `years` and `name`; the English `label` stays on the wire as a
//! ready-made line for clients without translations.

pub use my_fam_tree_domain::{DEFAULT_LIMIT, MAX_LIMIT, UpcomingFilter, build_upcoming};
use my_fam_tree_domain::{UpcomingEvent as DomainEvent, UpcomingKind};
use serde::Serialize;
use time::Date;
use utoipa::ToSchema;
use uuid::Uuid;

/// One enumerated future date as sent on the wire.
///
/// `kind` is one of `birthday`, `wedding_anniversary`, `death_anniversary`.
/// `person_id` is set for `birthday`/`death_anniversary`; `partnership_id`
/// (+ both partner ids) for `wedding_anniversary`. `name` is who the date
/// belongs to: the person, or `A & B` for a partnership (one name when only
/// one is known, empty when neither is). `label` is the same line rendered
/// in English ("Anna — 40th birthday").
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct UpcomingEvent {
    pub kind: String,
    pub next_date: Date,
    pub years: u32,
    pub person_id: Option<Uuid>,
    pub partnership_id: Option<Uuid>,
    pub partner_a_id: Option<Uuid>,
    pub partner_b_id: Option<Uuid>,
    pub name: String,
    pub label: String,
}

/// English ordinal suffix; 11/12/13 always `th`, otherwise by last digit.
fn ordinal_suffix(n: u32) -> &'static str {
    let last_two = n % 100;
    if (11..=13).contains(&last_two) {
        return "th";
    }
    match n % 10 {
        1 => "st",
        2 => "nd",
        3 => "rd",
        _ => "th",
    }
}

const fn kind_str(k: UpcomingKind) -> &'static str {
    match k {
        UpcomingKind::Birthday => "birthday",
        UpcomingKind::WeddingAnniversary => "wedding_anniversary",
        UpcomingKind::DeathAnniversary => "death_anniversary",
    }
}

/// Who the event belongs to: the person, or both partners of a partnership.
fn event_name(e: &DomainEvent) -> String {
    if e.kind != UpcomingKind::WeddingAnniversary {
        return e.primary_name.clone();
    }
    match e.secondary_name.as_deref() {
        Some(b) if !b.is_empty() && !e.primary_name.is_empty() => {
            format!("{} & {}", e.primary_name, b)
        }
        Some(b) if e.primary_name.is_empty() => b.to_owned(),
        _ => e.primary_name.clone(),
    }
}

impl From<DomainEvent> for UpcomingEvent {
    fn from(e: DomainEvent) -> Self {
        let name = event_name(&e);
        let ordinal = ordinal_suffix(e.years);
        let label = match e.kind {
            UpcomingKind::Birthday => format!("{name} — {}{ordinal} birthday", e.years),
            UpcomingKind::DeathAnniversary => format!("{name} — {}{ordinal} memorial", e.years),
            UpcomingKind::WeddingAnniversary => {
                let pair = if name.is_empty() { "Partnership" } else { name.as_str() };
                format!("{pair} — {}{ordinal} anniversary", e.years)
            }
        };
        Self {
            kind: kind_str(e.kind).to_owned(),
            next_date: e.next_date,
            years: e.years,
            person_id: e.person_id,
            partnership_id: e.partnership_id,
            partner_a_id: e.partner_a_id,
            partner_b_id: e.partner_b_id,
            name,
            label,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn event(
        kind: UpcomingKind,
        primary: &str,
        secondary: Option<&str>,
        years: u32,
    ) -> DomainEvent {
        DomainEvent {
            kind,
            next_date: time::macros::date!(2027 - 01 - 14),
            years,
            person_id: None,
            partnership_id: None,
            partner_a_id: None,
            partner_b_id: None,
            primary_name: primary.to_owned(),
            secondary_name: secondary.map(ToOwned::to_owned),
        }
    }

    #[test]
    fn sends_the_person_name_apart_from_the_english_label() {
        let birthday = UpcomingEvent::from(event(UpcomingKind::Birthday, "Lars Krause", None, 42));
        assert_eq!(birthday.name, "Lars Krause");
        assert_eq!(birthday.years, 42);
        assert_eq!(birthday.label, "Lars Krause — 42nd birthday");

        let memorial =
            UpcomingEvent::from(event(UpcomingKind::DeathAnniversary, "Hannelore Müller", None, 7));
        assert_eq!(memorial.name, "Hannelore Müller");
        assert_eq!(memorial.label, "Hannelore Müller — 7th memorial");
    }

    #[test]
    fn names_both_partners_of_an_anniversary() {
        let both =
            UpcomingEvent::from(event(UpcomingKind::WeddingAnniversary, "Anna", Some("Klaus"), 30));
        assert_eq!(both.name, "Anna & Klaus");
        assert_eq!(both.label, "Anna & Klaus — 30th anniversary");

        let second_only =
            UpcomingEvent::from(event(UpcomingKind::WeddingAnniversary, "", Some("Klaus"), 1));
        assert_eq!(second_only.name, "Klaus");

        let first_only =
            UpcomingEvent::from(event(UpcomingKind::WeddingAnniversary, "Anna", Some(""), 3));
        assert_eq!(first_only.name, "Anna");
        assert_eq!(first_only.label, "Anna — 3rd anniversary");
    }

    #[test]
    fn leaves_the_name_empty_when_no_partner_is_known() {
        let nameless = UpcomingEvent::from(event(UpcomingKind::WeddingAnniversary, "", None, 21));
        assert_eq!(nameless.name, "");
        assert_eq!(nameless.label, "Partnership — 21st anniversary");
    }

    #[test]
    fn ordinal_suffix_handles_teens_and_units() {
        assert_eq!(ordinal_suffix(1), "st");
        assert_eq!(ordinal_suffix(2), "nd");
        assert_eq!(ordinal_suffix(3), "rd");
        assert_eq!(ordinal_suffix(4), "th");
        assert_eq!(ordinal_suffix(11), "th");
        assert_eq!(ordinal_suffix(12), "th");
        assert_eq!(ordinal_suffix(13), "th");
        assert_eq!(ordinal_suffix(21), "st");
        assert_eq!(ordinal_suffix(112), "th");
    }
}
