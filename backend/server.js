const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const cron = require('node-cron');
const Database = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
const db = new Database();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '../')));

// API Routes

// Tasks endpoints
app.get('/api/tasks', (req, res) => {
    const { search, status, priority, category_id, due_date } = req.query;
    
    if (search || status || priority || category_id || due_date) {
        // Use search with filters
        const filters = { search, status, priority, category_id, due_date };
        db.searchTasks(filters, (err, tasks) => {
            if (err) {
                console.error('Error searching tasks:', err);
                return res.status(500).json({ error: 'Failed to search tasks' });
            }
            
            // Process tasks to format tags
            const processedTasks = tasks.map(task => ({
                ...task,
                tags: task.tags || '',
                tag_colors: task.tag_colors || ''
            }));
            
            res.json(processedTasks);
        });
    } else {
        // Get all tasks
        db.getAllTasks((err, tasks) => {
            if (err) {
                console.error('Error fetching tasks:', err);
                return res.status(500).json({ error: 'Failed to fetch tasks' });
            }
            
            // Process tasks to format tags
            const processedTasks = tasks.map(task => ({
                ...task,
                tags: task.tags || '',
                tag_colors: task.tag_colors || ''
            }));
            
            res.json(processedTasks);
        });
    }
});

app.get('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    
    db.getTaskById(taskId, (err, task) => {
        if (err) {
            console.error('Error fetching task:', err);
            return res.status(500).json({ error: 'Failed to fetch task' });
        }
        
        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }
        
        res.json(task);
    });
});

app.post('/api/tasks', (req, res) => {
    const taskData = req.body;
    const tags = taskData.tags || [];
    delete taskData.tags;

    db.createTask(taskData, (err, taskId) => {
        if (err) {
            console.error('Error creating task:', err);
            return res.status(500).json({ error: 'Failed to create task' });
        }

        // Add tags to task
        if (tags.length > 0) {
            const tagPromises = tags.map(tagId => {
                return new Promise((resolve, reject) => {
                    db.addTagToTask(taskId, tagId, (err) => {
                        if (err) reject(err);
                        else resolve();
                    });
                });
            });

            Promise.all(tagPromises)
                .then(() => {
                    res.status(201).json({ id: taskId, message: 'Task created successfully' });
                })
                .catch(err => {
                    console.error('Error adding tags to task:', err);
                    res.status(500).json({ error: 'Task created but failed to add tags' });
                });
        } else {
            res.status(201).json({ id: taskId, message: 'Task created successfully' });
        }
    });
});

app.put('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    const taskData = req.body;
    const tags = taskData.tags || [];
    delete taskData.tags;

    db.updateTask(taskId, taskData, (err) => {
        if (err) {
            console.error('Error updating task:', err);
            return res.status(500).json({ error: 'Failed to update task' });
        }

        // Remove existing tags and add new ones
        db.db.run('DELETE FROM task_tags WHERE task_id = ?', [taskId], (err) => {
            if (err) {
                console.error('Error removing old tags:', err);
                return res.status(500).json({ error: 'Failed to update task tags' });
            }

            if (tags.length > 0) {
                const tagPromises = tags.map(tagId => {
                    return new Promise((resolve, reject) => {
                        db.addTagToTask(taskId, tagId, (err) => {
                            if (err) reject(err);
                            else resolve();
                        });
                    });
                });

                Promise.all(tagPromises)
                    .then(() => {
                        res.json({ message: 'Task updated successfully' });
                    })
                    .catch(err => {
                        console.error('Error adding new tags:', err);
                        res.status(500).json({ error: 'Task updated but failed to update tags' });
                    });
            } else {
                res.json({ message: 'Task updated successfully' });
            }
        });
    });
});

app.delete('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    
    db.deleteTask(taskId, (err) => {
        if (err) {
            console.error('Error deleting task:', err);
            return res.status(500).json({ error: 'Failed to delete task' });
        }
        
        res.json({ message: 'Task deleted successfully' });
    });
});

// Categories endpoints
app.get('/api/categories', (req, res) => {
    db.getAllCategories((err, categories) => {
        if (err) {
            console.error('Error fetching categories:', err);
            return res.status(500).json({ error: 'Failed to fetch categories' });
        }
        
        res.json(categories);
    });
});

app.post('/api/categories', (req, res) => {
    const categoryData = req.body;
    
    db.createCategory(categoryData, (err, categoryId) => {
        if (err) {
            console.error('Error creating category:', err);
            return res.status(500).json({ error: 'Failed to create category' });
        }
        
        res.status(201).json({ id: categoryId, message: 'Category created successfully' });
    });
});

// Tags endpoints
app.get('/api/tags', (req, res) => {
    db.getAllTags((err, tags) => {
        if (err) {
            console.error('Error fetching tags:', err);
            return res.status(500).json({ error: 'Failed to fetch tags' });
        }
        
        res.json(tags);
    });
});

app.post('/api/tags', (req, res) => {
    const tagData = req.body;
    
    db.createTag(tagData, (err, tagId) => {
        if (err) {
            console.error('Error creating tag:', err);
            return res.status(500).json({ error: 'Failed to create tag' });
        }
        
        res.status(201).json({ id: tagId, message: 'Tag created successfully' });
    });
});

// Task tags endpoints
app.get('/api/tasks/:id/tags', (req, res) => {
    const taskId = req.params.id;
    
    db.getTaskTags(taskId, (err, tags) => {
        if (err) {
            console.error('Error fetching task tags:', err);
            return res.status(500).json({ error: 'Failed to fetch task tags' });
        }
        
        res.json(tags);
    });
});

app.post('/api/tasks/:taskId/tags/:tagId', (req, res) => {
    const { taskId, tagId } = req.params;
    
    db.addTagToTask(taskId, tagId, (err) => {
        if (err) {
            console.error('Error adding tag to task:', err);
            return res.status(500).json({ error: 'Failed to add tag to task' });
        }
        
        res.json({ message: 'Tag added to task successfully' });
    });
});

app.delete('/api/tasks/:taskId/tags/:tagId', (req, res) => {
    const { taskId, tagId } = req.params;
    
    db.removeTagFromTask(taskId, tagId, (err) => {
        if (err) {
            console.error('Error removing tag from task:', err);
            return res.status(500).json({ error: 'Failed to remove tag from task' });
        }
        
        res.json({ message: 'Tag removed from task successfully' });
    });
});

// Statistics endpoint
app.get('/api/stats', (req, res) => {
    db.getAllTasks((err, tasks) => {
        if (err) {
            console.error('Error fetching tasks for stats:', err);
            return res.status(500).json({ error: 'Failed to fetch statistics' });
        }
        
        const stats = {
            total: tasks.length,
            pending: tasks.filter(task => task.status === 'pending').length,
            inProgress: tasks.filter(task => task.status === 'in-progress').length,
            completed: tasks.filter(task => task.status === 'completed').length,
            overdue: tasks.filter(task => {
                if (!task.due_date || task.status === 'completed') return false;
                return new Date(task.due_date) < new Date();
            }).length,
            categories: {},
            priorities: { high: 0, medium: 0, low: 0 }
        };

        // Category breakdown
        tasks.forEach(task => {
            const category = task.category_name || 'Uncategorized';
            stats.categories[category] = (stats.categories[category] || 0) + 1;
            
            // Priority breakdown
            if (task.priority === 1) stats.priorities.high++;
            else if (task.priority === 2) stats.priorities.medium++;
            else stats.priorities.low++;
        });
        
        res.json(stats);
    });
});

// Reminders endpoint
app.get('/api/reminders', (req, res) => {
    db.getPendingReminders((err, reminders) => {
        if (err) {
            console.error('Error fetching reminders:', err);
            return res.status(500).json({ error: 'Failed to fetch reminders' });
        }
        
        res.json(reminders);
    });
});

// Serve the main application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../src/index.html'));
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Reminder system using cron jobs
// Check for pending reminders every minute
cron.schedule('* * * * *', () => {
    db.getPendingReminders((err, reminders) => {
        if (err) {
            console.error('Error checking reminders:', err);
            return;
        }

        reminders.forEach(reminder => {
            console.log(`Reminder: ${reminder.task_title} - ${reminder.message || 'Task reminder'}`);
            
            // Mark reminder as sent
            db.markReminderAsSent(reminder.id, (err) => {
                if (err) {
                    console.error('Error marking reminder as sent:', err);
                }
            });

            // Here you could implement email notifications, push notifications, etc.
            // For now, just log to console
        });
    });
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\nReceived SIGINT. Graceful shutdown...');
    db.close();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\nReceived SIGTERM. Graceful shutdown...');
    db.close();
    process.exit(0);
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Görev Yönetimi Uygulaması başlatıldı!`);
    console.log(`📱 Web arayüzü: http://localhost:${PORT}`);
    console.log(`🔗 API base URL: http://localhost:${PORT}/api`);
    console.log(`📊 Sağlık kontrolü: http://localhost:${PORT}/api/health`);
    console.log(`⏰ Hatırlatıcı sistemi aktif`);
    console.log(`\n✨ Geliştirme modu için: npm run dev`);
    console.log(`🛑 Durdurmak için: Ctrl+C\n`);
});

module.exports = app;