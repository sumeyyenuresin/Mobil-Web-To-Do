const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
    constructor() {
        this.db = new sqlite3.Database(path.join(__dirname, 'todo.db'), (err) => {
            if (err) {
                console.error('Veritabanı bağlantı hatası:', err.message);
            } else {
                console.log('SQLite veritabanına bağlandı.');
                this.init();
            }
        });
    }

    init() {
        // Create tables in sequence to avoid race conditions
        this.db.serialize(() => {
            // Kategoriler tablosu
            this.db.run(`
                CREATE TABLE IF NOT EXISTS categories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT UNIQUE NOT NULL,
                    color TEXT DEFAULT '#007bff',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `, (err) => {
                if (err) console.error('Error creating categories table:', err);
            });

            // Etiketler tablosu
            this.db.run(`
                CREATE TABLE IF NOT EXISTS tags (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT UNIQUE NOT NULL,
                    color TEXT DEFAULT '#6c757d',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `, (err) => {
                if (err) console.error('Error creating tags table:', err);
            });

            // Görevler tablosu
            this.db.run(`
                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    description TEXT,
                    priority INTEGER DEFAULT 2 CHECK (priority IN (1, 2, 3)),
                    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'completed')),
                    category_id INTEGER,
                    due_date DATETIME,
                    reminder_date DATETIME,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    completed_at DATETIME,
                    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
                )
            `, (err) => {
                if (err) console.error('Error creating tasks table:', err);
            });

            // Görev-Etiket ilişki tablosu
            this.db.run(`
                CREATE TABLE IF NOT EXISTS task_tags (
                    task_id INTEGER,
                    tag_id INTEGER,
                    PRIMARY KEY (task_id, tag_id),
                    FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
                    FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
                )
            `, (err) => {
                if (err) console.error('Error creating task_tags table:', err);
            });

            // Hatırlatıcılar tablosu
            this.db.run(`
                CREATE TABLE IF NOT EXISTS reminders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER NOT NULL,
                    reminder_time DATETIME NOT NULL,
                    message TEXT,
                    is_sent BOOLEAN DEFAULT FALSE,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
                )
            `, (err) => {
                if (err) console.error('Error creating reminders table:', err);
                else {
                    // Seed default data after all tables are created
                    setTimeout(() => this.seedDefaultData(), 500);
                }
            });
        });
    }

    seedDefaultData() {
        // Varsayılan kategoriler
        const defaultCategories = [
            { name: 'Kişisel', color: '#28a745' },
            { name: 'İş', color: '#007bff' },
            { name: 'Alışveriş', color: '#ffc107' },
            { name: 'Sağlık', color: '#dc3545' },
            { name: 'Eğitim', color: '#6f42c1' }
        ];

        defaultCategories.forEach(category => {
            this.db.run(
                'INSERT OR IGNORE INTO categories (name, color) VALUES (?, ?)',
                [category.name, category.color]
            );
        });

        // Varsayılan etiketler
        const defaultTags = [
            { name: 'Acil', color: '#dc3545' },
            { name: 'Önemli', color: '#fd7e14' },
            { name: 'Kolay', color: '#28a745' },
            { name: 'Zor', color: '#6f42c1' },
            { name: 'Hızlı', color: '#17a2b8' }
        ];

        defaultTags.forEach(tag => {
            this.db.run(
                'INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)',
                [tag.name, tag.color]
            );
        });
    }

    // Görev CRUD işlemleri
    getAllTasks(callback) {
        const query = `
            SELECT 
                t.*,
                c.name as category_name,
                c.color as category_color,
                GROUP_CONCAT(tag.name) as tags,
                GROUP_CONCAT(tag.color) as tag_colors
            FROM tasks t 
            LEFT JOIN categories c ON t.category_id = c.id
            LEFT JOIN task_tags tt ON t.id = tt.task_id
            LEFT JOIN tags tag ON tt.tag_id = tag.id
            GROUP BY t.id
            ORDER BY t.created_at DESC
        `;
        this.db.all(query, callback);
    }

    getTaskById(id, callback) {
        const query = `
            SELECT 
                t.*,
                c.name as category_name,
                c.color as category_color
            FROM tasks t 
            LEFT JOIN categories c ON t.category_id = c.id
            WHERE t.id = ?
        `;
        this.db.get(query, [id], callback);
    }

    createTask(task, callback) {
        const query = `
            INSERT INTO tasks (title, description, priority, status, category_id, due_date, reminder_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        this.db.run(query, [
            task.title,
            task.description,
            task.priority,
            task.status || 'pending',
            task.category_id,
            task.due_date,
            task.reminder_date
        ], function(err) {
            callback(err, this ? this.lastID : null);
        });
    }

    updateTask(id, task, callback) {
        const query = `
            UPDATE tasks 
            SET title = ?, description = ?, priority = ?, status = ?, 
                category_id = ?, due_date = ?, reminder_date = ?, updated_at = CURRENT_TIMESTAMP,
                completed_at = CASE WHEN status = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END
            WHERE id = ?
        `;
        this.db.run(query, [
            task.title,
            task.description,
            task.priority,
            task.status,
            task.category_id,
            task.due_date,
            task.reminder_date,
            id
        ], callback);
    }

    deleteTask(id, callback) {
        this.db.run('DELETE FROM tasks WHERE id = ?', [id], callback);
    }

    // Kategori işlemleri
    getAllCategories(callback) {
        this.db.all('SELECT * FROM categories ORDER BY name', callback);
    }

    createCategory(category, callback) {
        this.db.run(
            'INSERT INTO categories (name, color) VALUES (?, ?)',
            [category.name, category.color],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    }

    // Etiket işlemleri
    getAllTags(callback) {
        this.db.all('SELECT * FROM tags ORDER BY name', callback);
    }

    createTag(tag, callback) {
        this.db.run(
            'INSERT INTO tags (name, color) VALUES (?, ?)',
            [tag.name, tag.color],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    }

    // Görev-Etiket ilişkileri
    addTagToTask(taskId, tagId, callback) {
        this.db.run(
            'INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)',
            [taskId, tagId],
            callback
        );
    }

    removeTagFromTask(taskId, tagId, callback) {
        this.db.run(
            'DELETE FROM task_tags WHERE task_id = ? AND tag_id = ?',
            [taskId, tagId],
            callback
        );
    }

    getTaskTags(taskId, callback) {
        const query = `
            SELECT t.* FROM tags t
            INNER JOIN task_tags tt ON t.id = tt.tag_id
            WHERE tt.task_id = ?
        `;
        this.db.all(query, [taskId], callback);
    }

    // Filtreleme ve arama
    searchTasks(filters, callback) {
        let query = `
            SELECT 
                t.*,
                c.name as category_name,
                c.color as category_color,
                GROUP_CONCAT(tag.name) as tags
            FROM tasks t 
            LEFT JOIN categories c ON t.category_id = c.id
            LEFT JOIN task_tags tt ON t.id = tt.task_id
            LEFT JOIN tags tag ON tt.tag_id = tag.id
            WHERE 1=1
        `;
        let params = [];

        if (filters.search) {
            query += ' AND (t.title LIKE ? OR t.description LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`);
        }

        if (filters.status) {
            query += ' AND t.status = ?';
            params.push(filters.status);
        }

        if (filters.priority) {
            query += ' AND t.priority = ?';
            params.push(filters.priority);
        }

        if (filters.category_id) {
            query += ' AND t.category_id = ?';
            params.push(filters.category_id);
        }

        if (filters.due_date) {
            query += ' AND DATE(t.due_date) = DATE(?)';
            params.push(filters.due_date);
        }

        query += ' GROUP BY t.id ORDER BY t.created_at DESC';

        this.db.all(query, params, callback);
    }

    // Hatırlatıcı işlemleri
    getPendingReminders(callback) {
        const query = `
            SELECT r.*, t.title as task_title
            FROM reminders r
            INNER JOIN tasks t ON r.task_id = t.id
            WHERE r.is_sent = FALSE AND r.reminder_time <= CURRENT_TIMESTAMP
        `;
        this.db.all(query, callback);
    }

    markReminderAsSent(id, callback) {
        this.db.run('UPDATE reminders SET is_sent = TRUE WHERE id = ?', [id], callback);
    }

    close() {
        this.db.close((err) => {
            if (err) {
                console.error(err.message);
            } else {
                console.log('Veritabanı bağlantısı kapatıldı.');
            }
        });
    }
}

module.exports = Database;