import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";

const dataDirectory = new URL("./data/", import.meta.url);
mkdirSync(dataDirectory, { recursive: true });

const database = new DatabaseSync(new URL("notes.sqlite", dataDirectory));
database.exec(`
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY,
        title TEXT NOT NULL CHECK (length(trim(title)) > 0),
        body TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array')
    ) STRICT
`);

const selectAll = database.prepare("SELECT id, title, body, tags FROM notes ORDER BY id");
const selectByTag = database.prepare(`
    SELECT id, title, body, tags
    FROM notes
    WHERE EXISTS (SELECT 1 FROM json_each(notes.tags) WHERE value = ?)
    ORDER BY id
`);
const insert = database.prepare(`
    INSERT INTO notes (title, body, tags) VALUES (?, ?, ?)
    RETURNING id, title, body, tags
`);
const update = database.prepare(`
    UPDATE notes SET title = ?, body = ?, tags = ? WHERE id = ?
    RETURNING id, title, body, tags
`);
const remove = database.prepare("DELETE FROM notes WHERE id = ?");

function parseNote(row) {
    return { ...row, tags: JSON.parse(row.tags) };
}

export function listNotes(tag) {
    const rows = tag === undefined ? selectAll.all() : selectByTag.all(tag);
    return rows.map(parseNote);
}

export function createNote({ title, body, tags }) {
    return parseNote(insert.get(title, body, JSON.stringify(tags)));
}

export function updateNote(id, { title, body, tags }) {
    const row = update.get(title, body, JSON.stringify(tags), id);
    return row ? parseNote(row) : null;
}

export function deleteNote(id) {
    return remove.run(id).changes > 0;
}