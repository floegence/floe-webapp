//! Standalone catalogue with no platform or product imports.
use Tone::*;
use floe_ui::prelude::*;

#[derive(Clone, Copy, PartialEq, Default)]
enum Page {
    #[default]
    Library,
    Activity,
    Overview,
    Settings,
}
#[derive(Clone)]
enum Msg {
    Go(Page),
    Search(String),
    Select(u64),
    PickEvent(u64),
    Dark,
    Details,
    Name(String),
    Reset,
}
struct Gallery {
    page: Page,
    dark: bool,
    details: bool,
    name: String,
    query: String,
    selection: Option<u64>,
    event: Option<u64>,
    library: Rows,
    activity: Option<Rows>,
}
const TITLES: [&str; 12] = [
    "Coastal routes",
    "Spring inventory",
    "Atlas of materials",
    "Field interviews",
    "Type specimens",
    "Wayfinding system",
    "Prototype archive",
    "Release calendar",
    "Design principles",
    "Research notes",
    "Accessibility report",
    "Editorial review",
];
const TYPES: [&str; 4] = ["Research", "Design", "Reference", "Planning"];
fn library(query: &str, details: bool) -> Rows {
    let q = query.trim().to_lowercase();
    Rows::new(TITLES.iter().enumerate().filter_map(|(i, title)| {
        let group = TYPES[i % 4];
        let detail = format!("{group}   /   Studio {}", i % 3 + 1);
        if !format!("{title} {detail}").to_lowercase().contains(&q) {
            return None;
        }
        Some(Row {
            key: i as u64,
            title: title.to_string(),
            detail: if details { detail } else { String::new() },
            badge: format!("{} items", 12 + i * 3),
            height: if details { 58 } else { 36 },
        })
    }))
}
impl Default for Gallery {
    fn default() -> Self {
        Self {
            page: Page::Library,
            dark: false,
            details: true,
            name: "Northwind".into(),
            query: String::new(),
            selection: None,
            event: None,
            library: library("", true),
            activity: None,
        }
    }
}
type E = Element<Msg>;
impl Gallery {
    fn navigation(&self, compact: bool) -> E {
        let mut nav = if compact {
            E::row("navigation").height(36.)
        } else {
            E::column("navigation")
                .gap(5.)
                .child(E::label("brand", "Floe   /   Gallery", Eyebrow).height(52.))
        };
        for (id, title, page) in [
            ("nav.library", "Library", Page::Library),
            ("nav.activity", "Activity", Page::Activity),
            ("nav.overview", "Overview", Page::Overview),
            ("nav.settings", "Settings", Page::Settings),
        ] {
            let item = E::button(id, title, Msg::Go(page)).selected(page == self.page);
            nav = nav.child(if compact { item.grow() } else { item });
        }
        if compact {
            nav
        } else {
            nav.child(E::column("space").grow()).child(E::switch(
                "mode",
                "Dark mode",
                self.dark,
                Msg::Dark,
            ))
        }
    }
    fn content(&self, compact: bool) -> E {
        let body = E::column("body").gap(12.);
        match self.page {
            Page::Library => {
                let caption = self
                    .selection
                    .map(|k| format!("Selected   /   {}", TITLES[k as usize]))
                    .unwrap_or_else(|| format!("{} collections", self.library.len()));
                let holder = E::card("shelf").grow().padding(12.);
                body.child(E::label("heading", "Library", Title))
                    .child(E::input(
                        "query",
                        "Search collections",
                        &self.query,
                        Msg::Search,
                    ))
                    .child(if self.library.is_empty() {
                        holder
                            .child(E::label("empty", "No collections found", Body))
                            .child(
                                E::button("reset", "Clear search", Msg::Search(String::new()))
                                    .width(130.),
                            )
                    } else {
                        holder.child(E::list(
                            "collections",
                            "Collections",
                            self.library.clone(),
                            self.selection,
                            Msg::Select,
                        ))
                    })
                    .child(E::label("summary", caption, Caption))
            }
            Page::Activity => {
                let summary = self
                    .event
                    .map(|k| format!("Selected event {}", k + 1))
                    .unwrap_or_else(|| "100,000 events".into());
                body.child(E::label("heading", "Activity", Title))
                    .child(E::label("summary", summary, Caption))
                    .child(E::card("log").grow().child(E::list(
                        "events",
                        "Events",
                        self.activity.clone().unwrap(),
                        self.event,
                        Msg::PickEvent,
                    )))
            }
            Page::Settings => body.child(E::label("heading", "Settings", Title)).child(
                E::card("preferences")
                    .gap(8.)
                    .child(E::label("workspace-label", "Workspace name", Body))
                    .child(E::input(
                        "workspace",
                        "Workspace name",
                        &self.name,
                        Msg::Name,
                    ))
                    .child(E::switch(
                        "show-details",
                        "Collection details",
                        self.details,
                        Msg::Details,
                    ))
                    .child(E::switch("appearance", "Dark mode", self.dark, Msg::Dark))
                    .child(
                        E::button("defaults", "Restore defaults", Msg::Reset)
                            .width(170.)
                            .primary(),
                    ),
            ),
            Page::Overview => overview(body, &self.name, compact),
        }
    }
}
impl Application for Gallery {
    type Message = Msg;
    const TITLE: &'static str = "Floe UI Gallery";
    fn dark(&self) -> bool {
        self.dark
    }
    fn view(&self, cx: &ViewContext) -> E {
        let compact = cx.compact();
        let nav = self.navigation(compact);
        let main = self.content(compact);
        if compact {
            E::column("app")
                .padding(10.)
                .gap(14.)
                .child(nav)
                .child(main.grow())
        } else {
            E::split("app", nav, main.padding(12.), 192., 158., 310.).padding(18.)
        }
    }
    fn update(&mut self, msg: Msg) {
        match msg {
            Msg::Go(page) => {
                self.page = page;
                if page == Page::Activity && self.activity.is_none() {
                    self.activity = Some(events());
                }
            }
            Msg::Select(key) => {
                if self.library.position(key).is_some() {
                    self.selection = Some(key);
                }
            }
            Msg::PickEvent(key) => self.event = Some(key),
            Msg::Dark => self.dark = !self.dark,
            Msg::Name(name) => self.name = name,
            Msg::Reset => {
                self.name = "Northwind".into();
                self.details = true;
                self.dark = false;
                self.library = library(&self.query, true);
            }
            Msg::Search(q) => {
                self.query = q;
                self.library = library(&self.query, self.details);
                self.selection = self
                    .selection
                    .filter(|k| self.library.position(*k).is_some());
            }
            Msg::Details => {
                self.details = !self.details;
                self.library = library(&self.query, self.details);
            }
        }
    }
}
fn events() -> Rows {
    let height = |i: usize| if i.is_multiple_of(3) { 56 } else { 34 };
    Rows::indexed(100_000, height, move |i| {
        let rich = i.is_multiple_of(3);
        Row {
            key: i as u64,
            title: format!("Event {:06}", i + 1),
            detail: if rich {
                TITLES[(i / 3) % 12].into()
            } else {
                String::new()
            },
            badge: TYPES[i % 4].into(),
            height: height(i),
        }
    })
}
mod overview;
use overview::overview;
floe_ui::launch!(Gallery);

#[cfg(test)]
mod tests;
