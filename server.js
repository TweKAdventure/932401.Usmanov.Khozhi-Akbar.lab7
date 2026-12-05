import express from "express";
import { createNote, deleteNote, listNotes, updateNote } from "./database.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

function parseNote(input) {
    const { title, body = "", tags = [] } = input ?? {};
    if (typeof title !== "string" || title.trim() === "") {
        return { error: "Введите название заметки." };
    }
    if (typeof body !== "string") {
        return { error: "Поле body должно быть строкой." };
    }
    if (!Array.isArray(tags) || !tags.every(tag => typeof tag === "string" && tag.trim() !== "")) {
        return { error: "Поле tags должно быть массивом непустых строк." };
    }
    return { title: title.trim(), body, tags: tags.map(tag => tag.trim()) };
}

function requireNoteId(req, res, next) {
    const id = Number(req.params.id);
    if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ error: "ID должен быть положительным целым числом." });
    }
    res.locals.noteId = id;
    next();
}

app.get("/api/notes", (req, res) => {
    const { tag } = req.query;
    if (tag !== undefined && (typeof tag !== "string" || tag.trim() === "")) {
        return res.status(400).json({ error: "Передайте один непустой тег." });
    }
    res.json(listNotes(tag?.trim()));
});

app.post("/api/notes", (req, res) => {
    const note = parseNote(req.body);
    if (note.error) return res.status(400).json({ error: note.error });
    res.status(201).json(createNote(note));
});

app.put("/api/notes/:id", requireNoteId, (req, res) => {
    const note = parseNote(req.body);
    if (note.error) return res.status(400).json({ error: note.error });

    const updatedNote = updateNote(res.locals.noteId, note);
    if (!updatedNote) return res.status(404).json({ error: "Заметка не найдена." });
    res.json(updatedNote);
});

app.delete("/api/notes/:id", requireNoteId, (_req, res) => {
    if (!deleteNote(res.locals.noteId)) {
        return res.status(404).json({ error: "Заметка не найдена." });
    }
    res.status(204).end();
});

app.use((_req, res) => res.status(404).json({ error: "Маршрут не найден." }));

app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Некорректный JSON." });
    }
    if (error.status >= 400 && error.status < 500) {
        return res.status(error.status).json({ error: "Не удалось обработать запрос." });
    }
    console.error(error);
    res.status(500).json({ error: "Внутренняя ошибка сервера." });
});

app.listen(port, "localhost", error => {
    if (error) {
        console.error(error.message);
        process.exitCode = 1;
        return;
    }
    console.log("http://localhost:" + port + "/api/notes");
});