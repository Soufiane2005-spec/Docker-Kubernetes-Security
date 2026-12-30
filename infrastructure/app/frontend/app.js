"use strict";

const $ = id => document.getElementById(id);
const state = { stories: [], loaded: false, editing: null, reading: null, deleting: null, busy: false, user: null, csrf: null, generation: 0, authMode: "login", favoritesOnly: false, covers: [] };
const reader = $("reader");
const editor = $("editor");
const confirmation = $("confirmation");

function isAdmin() {
    return state.user?.role === "admin";
}

function setAuthMode(mode) {
    state.authMode = mode;
    const register = mode === "register";
    $("login-heading").textContent = register ? "Create your account" : "Welcome back";
    $("login-subtitle").textContent = register ? "Join the library as a reader." : "Sign in to access your story collection.";
    $("login-submit").textContent = register ? "Create account" : "Sign in";
    $("auth-prompt").textContent = register ? "Already have an account?" : "New to SecureStories?";
    $("auth-toggle").textContent = register ? "Sign in" : "Create account";
    $("confirm-password-field").hidden = !register;
    $("register-confirm").required = register;
    $("login-password").autocomplete = register ? "new-password" : "current-password";
    $("login-password").minLength = register ? 12 : 0;
    $("login-password").value = "";
    $("register-confirm").value = "";
    loginError("");
}

function loginError(text) {
    $("login-error").textContent = text;
    $("login-error").hidden = !text;
}

function clearSession(message = "") {
    state.generation++;
    state.user = null;
    state.csrf = null;
    state.stories = [];
    state.covers = [];
    state.favoritesOnly = false;
    state.loaded = false;
    state.editing = state.reading = state.deleting = null;
    [reader, editor, confirmation].forEach(dialog => {
        if (dialog.open) dialog.close();
    });
    $("stories").replaceChildren();
    $("stories").setAttribute("aria-busy", "false");
    $("reader-content").textContent = "";
    $("reader-title").textContent = "";
    $("reader-date").textContent = "";
    $("delete-description").textContent = "";
    $("story-form").reset();
    $("search").value = "";
    $("sort").value = "newest";
    $("genre-filter").value = "";
    $("favorites-filter").setAttribute("aria-pressed", "false");
    $("story-count").textContent = "Loading stories…";
    $("home").hidden = true;
    $("main-nav").hidden = true;
    $("new-story").hidden = true;
    $("logout-btn").hidden = true;
    $("current-user").hidden = true;
    $("current-user").textContent = "";
    $("reader-edit").hidden = true;
    $("reader-delete").hidden = true;
    $("login-screen").hidden = false;
    $("login-password").value = "";
    setAuthMode("login");
    renderFeatured();
    notice("");
    loginError(message);
}

function applySession(data) {
    if (typeof data?.username !== "string" ||
        !["admin", "user"].includes(data.role) ||
        typeof data.csrf_token !== "string" || !data.csrf_token) {
        throw new Error("Invalid session response");
    }
    state.generation++;
    state.user = { username: data.username, role: data.role };
    state.csrf = data.csrf_token;
    $("current-user").textContent = data.username + " · " + (isAdmin() ? "Admin" : "Reader");
    $("current-user").hidden = false;
    $("logout-btn").hidden = false;
    $("new-story").hidden = !isAdmin();
    $("main-nav").hidden = false;
    $("reader-edit").hidden = !isAdmin();
    $("reader-delete").hidden = !isAdmin();
    $("login-screen").hidden = true;
    $("home").hidden = false;
    document.querySelector(".hero").style.backgroundImage = "url(/api/images/hero)";
    loginError("");
    notice("");
}

async function api(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { Accept: "application/json", ...(options.headers || {}) };
    if (!["GET", "HEAD", "OPTIONS"].includes(method) &&
        !["/login", "/register"].includes(path) && state.csrf) {
        headers["X-CSRF-Token"] = state.csrf;
    }
    const response = await fetch("/api" + path, {
        ...options, headers, credentials: "same-origin", cache: "no-store"
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 401 && !["/login", "/register", "/me"].includes(path)) {
            clearSession("Session expired. Please sign in again.");
        }
        const error = new Error(data?.error || "Request failed (" + response.status + ")");
        error.status = response.status;
        throw error;
    }
    return data;
}

function notice(text, error = false) {
    $("message").textContent = text;
    $("message").hidden = !text;
    $("message").classList.toggle("error", error);
}

async function checkHealth() {
    const status = $("status");
    try {
        const result = await api("/health");
        if (result?.status !== "ok") throw new Error("Unavailable");
        status.className = "connection online";
        status.lastElementChild.textContent = "API online";
    } catch {
        status.className = "connection offline";
        status.lastElementChild.textContent = "API offline";
    }
}

function coverUrl(story) {
    return "/api/images/" + encodeURIComponent(story.cover_key || "cover-0");
}

async function loadCovers() {
    if (!isAdmin()) return;
    try {
        const covers = await api("/covers");
        if (Array.isArray(covers) && isAdmin()) state.covers = covers;
    } catch {
        // Automatic selection still works if the cover list is unavailable.
    }
}

function populateCoverSelect(story) {
    const select = $("cover-select");
    select.replaceChildren();
    if (story) {
        const current = element("option", "", "Keep current cover");
        current.value = "keep";
        select.append(current);
    }
    const auto = element("option", "", "Automatic");
    auto.value = "auto";
    select.append(auto);
    state.covers.forEach(cover => {
        const option = element("option", "", cover.label);
        option.value = cover.image_key;
        select.append(option);
    });
    select.value = story ? "keep" : "auto";
}

async function toggleFavorite(id) {
    const story = findStory(id);
    if (!state.user || !story || state.busy) return;
    state.busy = true;
    const wasFavorite = story.is_favorite;
    try {
        const result = await api("/favorites/" + id, { method: wasFavorite ? "DELETE" : "PUT" });
        if (!state.user) return;
        story.is_favorite = result.is_favorite;
        renderStories();
        if (reader.open && Number(state.reading) === Number(id)) updateReaderFavorite(story);
    } catch (error) {
        if (state.user) notice(error.message, true);
    } finally {
        state.busy = false;
    }
}

function updateReaderFavorite(story) {
    $("reader-favorite").textContent = story.is_favorite ? "♥ Remove favorite" : "♡ Save to favorites";
    $("reader-favorite").setAttribute("aria-pressed", String(story.is_favorite));
}

function dateLabel(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", {
        month: "short", day: "numeric", year: "numeric"
    }).format(date);
}

function wordsLabel(content) {
    const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200)) + " min read";
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function action(label, className, handler) {
    const button = element("button", "button " + className, label);
    button.type = "button";
    button.addEventListener("click", handler);
    return button;
}

function renderFeatured() {
    const story = state.stories[0];
    $("hero-label").textContent = story ? "FEATURED STORY" : "YOUR STORY SPACE";
    $("hero-title").textContent = story ? story.title : "Every story starts somewhere.";
    $("hero-description").textContent = story ? story.content :
        "A place for your ideas, adventures and unforgettable moments.";
    $("featured-read").textContent = story ? "Read story →" : "Write a story +";
    $("featured-read").hidden = !story && !isAdmin();
}

function renderStories() {
    const search = $("search").value.trim().toLocaleLowerCase();
    const genre = $("genre-filter").value;
    const filtered = Boolean(search || genre || state.favoritesOnly);
    const stories = state.stories.filter(story =>
        (story.title + " " + story.content).toLocaleLowerCase().includes(search) &&
        (!genre || story.genre === genre) &&
        (!state.favoritesOnly || story.is_favorite)
    );
    const sort = $("sort").value;
    stories.sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) :
        sort === "oldest" ? Number(a.id) - Number(b.id) : Number(b.id) - Number(a.id));

    const container = $("stories");
    container.replaceChildren();
    container.setAttribute("aria-busy", "false");
    $("story-count").textContent = filtered ?
        stories.length + " of " + state.stories.length + " stories" :
        stories.length + (stories.length === 1 ? " story" : " stories");
    $("empty").hidden = stories.length !== 0;
    $("empty-action").hidden = !filtered && !isAdmin();
    if (!stories.length) {
        $("empty-title").textContent = filtered ? "No matching stories" : "No stories yet";
        $("empty-description").textContent = filtered ? "Try different filters or save a story to favorites." : (isAdmin() ? "Write your first story to begin your collection." : "There are no published stories yet.");
        $("empty-action").textContent = filtered ? "Clear filters" : "Write a story";
    }
    stories.forEach(story => {
        const card = element("article", "story-card");
        const cover = element("img", "cover");
        cover.src = coverUrl(story);
        cover.alt = "";
        cover.loading = "lazy";
        const body = element("div", "card-body");
        const meta = element("div", "card-meta");
        meta.append(element("span", "", (story.genre || "General") + " · " + dateLabel(story.created_at)), element("span", "", wordsLabel(story.content)));
        const title = element("h3", "", story.title);
        const excerpt = element("p", "excerpt", story.content);
        const actions = element("div", "card-actions");
        actions.append(action("Read story →", "read", () => openReader(story.id)));
        const favorite = action(story.is_favorite ? "♥" : "♡", "favorite-btn", () => toggleFavorite(story.id));
        favorite.setAttribute("aria-label", story.is_favorite ? "Remove favorite" : "Save favorite");
        favorite.setAttribute("aria-pressed", String(story.is_favorite));
        actions.append(favorite);
        if (isAdmin()) {
            actions.append(
                action("Edit", "ghost", () => openEditor(story.id)),
                action("Delete", "small-delete", () => openDelete(story.id))
            );
        }
        body.append(meta, title, excerpt, actions);
        card.append(cover, body);
        container.append(card);
    });
}

async function loadStories() {
    if (!state.user) return false;
    const generation = state.generation;
    $("stories").setAttribute("aria-busy", "true");
    try {
        const result = await api("/stories");
        if (generation !== state.generation || !state.user) return false;
        if (!Array.isArray(result)) throw new Error("Invalid API response");
        state.stories = result;
        state.loaded = true;
        renderFeatured();
        renderStories();
        return true;
    } catch {
        if (generation !== state.generation || !state.user) return false;
        $("stories").setAttribute("aria-busy", "false");
        if (!state.loaded) $("story-count").textContent = "Unable to load stories";
        notice("Unable to refresh stories. Check that the API and database are running.", true);
        return false;
    }
}

function findStory(id) {
    return state.stories.find(story => Number(story.id) === Number(id));
}

function openReader(id) {
    if (!state.user) return;
    const story = findStory(id);
    if (!story) return;
    state.reading = story.id;
    $("reader-title").textContent = story.title;
    $("reader-date").textContent = [story.genre, dateLabel(story.created_at), wordsLabel(story.content)].filter(Boolean).join(" · ");
    $("reader-content").textContent = story.content;
    $("reader-cover").className = "reader-cover";
    $("reader-cover").style.backgroundImage = "url(" + coverUrl(story) + ")";
    updateReaderFavorite(story);
    reader.showModal();
    reader.scrollTop = 0;
}

function openEditor(id = null) {
    if (!isAdmin()) return;
    const story = id === null ? null : findStory(id);
    if (id !== null && !story) return;
    if (reader.open) reader.close();
    state.editing = story ? story.id : null;
    $("story-form").reset();
    $("title").value = story?.title || "";
    $("content").value = story?.content || "";
    $("genre").value = story?.genre || "General";
    populateCoverSelect(story);
    $("editor-title").textContent = story ? "Edit story" : "Write a story";
    $("save-story").textContent = story ? "Save changes" : "Publish story";
    $("editor-error").hidden = true;
    editor.showModal();
    $("title").focus();
}

function openDelete(id) {
    if (!isAdmin()) return;
    const story = findStory(id);
    if (!story) return;
    if (reader.open) reader.close();
    state.deleting = story.id;
    $("delete-description").textContent = 'Remove "' + story.title + '" from your library?';
    $("delete-error").hidden = true;
    confirmation.showModal();
}

function lock(dialog, locked) {
    state.busy = locked;
    dialog.querySelectorAll("button").forEach(button => button.disabled = locked);
}

$("story-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (state.busy || !isAdmin()) return;
    const title = $("title").value.trim();
    const content = $("content").value.trim();
    $("editor-error").hidden = true;
    if (!title || title.length > 200 || !content) {
        $("editor-error").textContent = "Enter a title (up to 200 characters) and a story.";
        $("editor-error").hidden = false;
        return;
    }
    lock(editor, true);
    const id = state.editing;
    try {
        await api(id === null ? "/stories" : "/stories/" + id, {
            method: id === null ? "POST" : "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, content, genre: $("genre").value,
                ...($("cover-select").value === "keep" ? {} : { cover_key: $("cover-select").value }) })
        });
        editor.close();
        notice(id === null ? "Story published." : "Changes saved.");
        await loadStories();
    } catch (error) {
        if (!state.user) return;
        $("editor-error").textContent = error.message || "Unable to save your story.";
        $("editor-error").hidden = false;
    } finally {
        lock(editor, false);
    }
});

$("confirm-delete").addEventListener("click", async () => {
    if (state.busy || !isAdmin() || state.deleting === null) return;
    lock(confirmation, true);
    try {
        await api("/stories/" + state.deleting, { method: "DELETE" });
        confirmation.close();
        notice("Story deleted.");
        await loadStories();
    } catch (error) {
        if (!state.user) return;
        $("delete-error").textContent = error.message || "Unable to delete the story.";
        $("delete-error").hidden = false;
    } finally {
        lock(confirmation, false);
    }
});

$("new-story").addEventListener("click", () => openEditor());
$("featured-read").addEventListener("click", () => state.stories.length ? openReader(state.stories[0].id) : openEditor());
$("reader-edit").addEventListener("click", () => openEditor(state.reading));
$("reader-delete").addEventListener("click", () => openDelete(state.reading));
$("search").addEventListener("input", () => state.loaded && renderStories());
$("sort").addEventListener("change", () => state.loaded && renderStories());
$("genre-filter").addEventListener("change", () => state.loaded && renderStories());
$("favorites-filter").addEventListener("click", () => {
    state.favoritesOnly = !state.favoritesOnly;
    $("favorites-filter").setAttribute("aria-pressed", String(state.favoritesOnly));
    if (state.loaded) renderStories();
});
$("reader-favorite").addEventListener("click", () => toggleFavorite(state.reading));
$("empty-action").addEventListener("click", () => {
    if ($("search").value.trim() || $("genre-filter").value || state.favoritesOnly) {
        $("search").value = "";
        $("genre-filter").value = "";
        state.favoritesOnly = false;
        $("favorites-filter").setAttribute("aria-pressed", "false");
        renderStories();
        $("search").focus();
    } else openEditor();
});
document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => $(button.dataset.close).close());
});
[editor, confirmation].forEach(dialog => {
    dialog.addEventListener("cancel", event => { if (state.busy) event.preventDefault(); });
});

$("auth-toggle").addEventListener("click", () => {
    if (!$("login-submit").disabled) setAuthMode(state.authMode === "register" ? "login" : "register");
});

$("login-form").addEventListener("submit", async event => {
    event.preventDefault();
    if ($("login-submit").disabled) return;
    const registering = state.authMode === "register";
    if (registering && $("login-password").value !== $("register-confirm").value) {
        loginError("Passwords do not match.");
        return;
    }
    $("login-submit").disabled = true;
    $("auth-toggle").disabled = true;
    loginError("");
    try {
        const data = await api(registering ? "/register" : "/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: $("login-username").value.trim(),
                password: $("login-password").value
            })
        });
        $("login-form").reset();
        applySession(data);
        await loadCovers();
        await loadStories();
    } catch (error) {
        loginError(error.message || "Unable to sign in.");
    } finally {
        $("login-password").value = "";
        $("register-confirm").value = "";
        $("login-submit").disabled = false;
        $("auth-toggle").disabled = false;
    }
});

$("logout-btn").addEventListener("click", async () => {
    if (!state.user || $("logout-btn").disabled) return;
    $("logout-btn").disabled = true;
    try {
        await api("/logout", { method: "POST" });
        clearSession();
        $("login-username").focus();
    } catch (error) {
        if (state.user) notice(error.message || "Unable to sign out.", true);
    } finally {
        $("logout-btn").disabled = false;
    }
});

async function initialize() {
    checkHealth();
    try {
        applySession(await api("/me"));
        await loadCovers();
        await loadStories();
    } catch (error) {
        clearSession(error.status === 401 ? "" : "Unable to verify session. Please sign in.");
    } finally {
        $("login-submit").disabled = false;
    }
}

initialize();
