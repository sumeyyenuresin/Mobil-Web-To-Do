// Task Management Application
class TaskManager {
    constructor() {
        this.tasks = [];
        this.categories = [];
        this.tags = [];
        this.currentEditingTask = null;
        this.currentView = 'grid';
        this.filters = {
            search: '',
            status: '',
            priority: '',
            category_id: '',
            due_date: ''
        };
        
        this.init();
    }

    async init() {
        try {
            await this.loadInitialData();
            this.bindEvents();
            this.initTheme();
            this.renderTasks();
            this.updateStats();
        } catch (error) {
            console.error('Initialization error:', error);
            this.showToast('Uygulama başlatılırken hata oluştu', 'error');
        }
    }

    // API Methods
    async makeRequest(url, options = {}) {
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
            },
        };

        const mergedOptions = { ...defaultOptions, ...options };
        
        try {
            const response = await fetch(`http://localhost:3000${url}`, mergedOptions);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    async loadInitialData() {
        this.showLoading(true);
        
        try {
            const [tasksData, categoriesData, tagsData] = await Promise.all([
                this.makeRequest('/api/tasks'),
                this.makeRequest('/api/categories'),
                this.makeRequest('/api/tags')
            ]);

            this.tasks = tasksData;
            this.categories = categoriesData;
            this.tags = tagsData;

            this.populateFilters();
            this.populateTaskForm();
        } finally {
            this.showLoading(false);
        }
    }

    // Event Binding
    bindEvents() {
        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        
        // Stats toggle
        document.getElementById('statsBtn').addEventListener('click', () => this.toggleStats());
        
        // Add task button
        document.getElementById('addTaskBtn').addEventListener('click', () => this.openTaskModal());
        
        // Search
        const searchInput = document.getElementById('searchInput');
        searchInput.addEventListener('input', (e) => {
            this.filters.search = e.target.value;
            this.debounce(() => this.applyFilters(), 300)();
        });

        // Filters
        ['statusFilter', 'priorityFilter', 'categoryFilter', 'dueDateFilter'].forEach(filterId => {
            document.getElementById(filterId).addEventListener('change', (e) => {
                const filterKey = filterId.replace('Filter', '');
                const key = filterKey === 'category' ? 'category_id' : 
                           filterKey === 'dueDate' ? 'due_date' : filterKey;
                this.filters[key] = e.target.value;
                this.applyFilters();
            });
        });

        // Clear filters
        document.getElementById('clearFilters').addEventListener('click', () => this.clearFilters());

        // View toggle
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.currentView = e.target.closest('.view-btn').dataset.view;
                this.updateViewButtons();
                this.renderTasks();
            });
        });

        // Modal events
        this.bindModalEvents();
    }

    bindModalEvents() {
        const taskModal = document.getElementById('taskModal');
        const modalClose = document.getElementById('modalClose');
        const cancelBtn = document.getElementById('cancelBtn');
        const taskForm = document.getElementById('taskForm');

        // Close modal events
        [modalClose, cancelBtn].forEach(element => {
            element.addEventListener('click', () => this.closeTaskModal());
        });

        // Close on backdrop click
        taskModal.addEventListener('click', (e) => {
            if (e.target === taskModal) {
                this.closeTaskModal();
            }
        });

        // Form submission
        taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveTask();
        });

        // ESC key to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && taskModal.classList.contains('show')) {
                this.closeTaskModal();
            }
        });
    }

    // Theme Management
    initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcon(newTheme);
    }

    updateThemeIcon(theme) {
        const themeIcon = document.querySelector('#themeToggle i');
        themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }

    // Stats Management
    toggleStats() {
        const statsSection = document.getElementById('statsSection');
        const isVisible = !statsSection.classList.contains('d-none');
        
        if (isVisible) {
            statsSection.classList.add('d-none');
        } else {
            statsSection.classList.remove('d-none');
            this.updateStats();
        }
    }

    updateStats() {
        const stats = {
            total: this.tasks.length,
            pending: this.tasks.filter(task => task.status === 'pending').length,
            inProgress: this.tasks.filter(task => task.status === 'in-progress').length,
            completed: this.tasks.filter(task => task.status === 'completed').length
        };

        document.getElementById('totalTasks').textContent = stats.total;
        document.getElementById('pendingTasks').textContent = stats.pending;
        document.getElementById('inProgressTasks').textContent = stats.inProgress;
        document.getElementById('completedTasks').textContent = stats.completed;
    }

    // Task Management
    async saveTask() {
        const formData = new FormData(document.getElementById('taskForm'));
        const taskData = Object.fromEntries(formData.entries());
        
        // Get selected tags
        const selectedTags = Array.from(document.querySelectorAll('.tag-checkbox input:checked'))
            .map(checkbox => parseInt(checkbox.value));

        taskData.tags = selectedTags;
        
        // Convert empty strings to null for optional fields
        ['category_id', 'due_date', 'reminder_date'].forEach(field => {
            if (!taskData[field]) {
                taskData[field] = null;
            }
        });

        try {
            this.showLoading(true);
            
            let result;
            if (this.currentEditingTask) {
                // Update existing task
                result = await this.makeRequest(`/api/tasks/${this.currentEditingTask.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(taskData)
                });
                this.showToast('Görev başarıyla güncellendi', 'success');
            } else {
                // Create new task
                result = await this.makeRequest('/api/tasks', {
                    method: 'POST',
                    body: JSON.stringify(taskData)
                });
                this.showToast('Görev başarıyla eklendi', 'success');
            }

            await this.loadInitialData();
            this.renderTasks();
            this.updateStats();
            this.closeTaskModal();
            
        } catch (error) {
            console.error('Save task error:', error);
            this.showToast('Görev kaydedilirken hata oluştu', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async deleteTask(taskId) {
        if (!confirm('Bu görevi silmek istediğinizden emin misiniz?')) {
            return;
        }

        try {
            this.showLoading(true);
            
            await this.makeRequest(`/api/tasks/${taskId}`, {
                method: 'DELETE'
            });

            await this.loadInitialData();
            this.renderTasks();
            this.updateStats();
            this.showToast('Görev başarıyla silindi', 'success');
            
        } catch (error) {
            console.error('Delete task error:', error);
            this.showToast('Görev silinirken hata oluştu', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async toggleTaskStatus(taskId, newStatus) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        try {
            task.status = newStatus;
            
            await this.makeRequest(`/api/tasks/${taskId}`, {
                method: 'PUT',
                body: JSON.stringify(task)
            });

            await this.loadInitialData();
            this.renderTasks();
            this.updateStats();
            
        } catch (error) {
            console.error('Toggle task status error:', error);
            this.showToast('Görev durumu güncellenirken hata oluştu', 'error');
        }
    }

    // Modal Management
    openTaskModal(task = null) {
        this.currentEditingTask = task;
        const modal = document.getElementById('taskModal');
        const modalTitle = document.getElementById('modalTitle');
        const form = document.getElementById('taskForm');

        modalTitle.textContent = task ? 'Görevi Düzenle' : 'Yeni Görev Ekle';
        
        if (task) {
            this.populateTaskForm(task);
        } else {
            form.reset();
            this.clearTagSelection();
        }

        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    closeTaskModal() {
        const modal = document.getElementById('taskModal');
        modal.classList.remove('show');
        document.body.style.overflow = '';
        this.currentEditingTask = null;
    }

    // Form Management
    populateFilters() {
        const categoryFilter = document.getElementById('categoryFilter');
        categoryFilter.innerHTML = '<option value="">Tümü</option>';
        
        this.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categoryFilter.appendChild(option);
        });
    }

    populateTaskForm(task = null) {
        const categorySelect = document.getElementById('taskCategory');
        const tagsContainer = document.getElementById('tagsContainer');

        // Populate categories
        categorySelect.innerHTML = '<option value="">Kategori Seçin</option>';
        this.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            if (task && task.category_id === category.id) {
                option.selected = true;
            }
            categorySelect.appendChild(option);
        });

        // Populate tags
        tagsContainer.innerHTML = '';
        this.tags.forEach(tag => {
            const tagElement = document.createElement('label');
            tagElement.className = 'tag-checkbox';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = tag.id;
            checkbox.name = 'tags';
            
            if (task && task.tags && task.tags.includes(tag.name)) {
                checkbox.checked = true;
                tagElement.classList.add('checked');
            }

            checkbox.addEventListener('change', () => {
                tagElement.classList.toggle('checked', checkbox.checked);
            });

            const span = document.createElement('span');
            span.textContent = tag.name;
            span.style.color = tag.color;

            tagElement.appendChild(checkbox);
            tagElement.appendChild(span);
            tagsContainer.appendChild(tagElement);
        });

        // Populate form fields if editing
        if (task) {
            document.getElementById('taskTitle').value = task.title || '';
            document.getElementById('taskDescription').value = task.description || '';
            document.getElementById('taskPriority').value = task.priority || 2;
            document.getElementById('taskStatus').value = task.status || 'pending';
            
            if (task.due_date) {
                document.getElementById('taskDueDate').value = this.formatDateTimeForInput(task.due_date);
            }
            
            if (task.reminder_date) {
                document.getElementById('taskReminderDate').value = this.formatDateTimeForInput(task.reminder_date);
            }
        }
    }

    clearTagSelection() {
        document.querySelectorAll('.tag-checkbox').forEach(label => {
            const checkbox = label.querySelector('input');
            checkbox.checked = false;
            label.classList.remove('checked');
        });
    }

    // Filtering and Search
    applyFilters() {
        let filteredTasks = [...this.tasks];

        // Apply search filter
        if (this.filters.search) {
            const searchTerm = this.filters.search.toLowerCase();
            filteredTasks = filteredTasks.filter(task => 
                task.title.toLowerCase().includes(searchTerm) ||
                (task.description && task.description.toLowerCase().includes(searchTerm))
            );
        }

        // Apply status filter
        if (this.filters.status) {
            filteredTasks = filteredTasks.filter(task => task.status === this.filters.status);
        }

        // Apply priority filter
        if (this.filters.priority) {
            filteredTasks = filteredTasks.filter(task => task.priority == this.filters.priority);
        }

        // Apply category filter
        if (this.filters.category_id) {
            filteredTasks = filteredTasks.filter(task => task.category_id == this.filters.category_id);
        }

        // Apply due date filter
        if (this.filters.due_date) {
            filteredTasks = filteredTasks.filter(task => {
                if (!task.due_date) return false;
                const taskDate = new Date(task.due_date).toISOString().split('T')[0];
                return taskDate === this.filters.due_date;
            });
        }

        this.renderTasks(filteredTasks);
    }

    clearFilters() {
        this.filters = {
            search: '',
            status: '',
            priority: '',
            category_id: '',
            due_date: ''
        };

        // Reset form elements
        document.getElementById('searchInput').value = '';
        document.getElementById('statusFilter').value = '';
        document.getElementById('priorityFilter').value = '';
        document.getElementById('categoryFilter').value = '';
        document.getElementById('dueDateFilter').value = '';

        this.renderTasks();
    }

    // Rendering
    renderTasks(tasks = null) {
        const tasksToRender = tasks || this.tasks;
        const container = document.getElementById('tasksContainer');
        const noTasks = document.getElementById('noTasks');

        // Update container class based on view
        container.className = `tasks-container ${this.currentView}-view`;

        if (tasksToRender.length === 0) {
            container.innerHTML = '';
            noTasks.style.display = 'block';
            return;
        }

        noTasks.style.display = 'none';
        
        container.innerHTML = tasksToRender.map(task => this.createTaskCard(task)).join('');
        
        // Bind task actions
        this.bindTaskActions();
    }

    createTaskCard(task) {
        const priorityClass = this.getPriorityClass(task.priority);
        const statusClass = this.getStatusClass(task.status);
        const isCompleted = task.status === 'completed';
        
        const tags = task.tags ? task.tags.split(',').filter(tag => tag.trim()) : [];
        const tagsHtml = tags.map(tag => `<span class="tag">${tag.trim()}</span>`).join('');
        
        const dueDate = task.due_date ? new Date(task.due_date).toLocaleDateString('tr-TR') : null;
        const isOverdue = task.due_date && new Date(task.due_date) < new Date() && !isCompleted;

        return `
            <div class="task-card ${isCompleted ? 'completed' : ''}" data-task-id="${task.id}">
                <div class="task-header">
                    <div>
                        <h3 class="task-title">${task.title}</h3>
                        <span class="priority-badge priority-${priorityClass}">
                            ${this.getPriorityText(task.priority)}
                        </span>
                    </div>
                </div>
                
                ${task.description ? `<p class="task-description">${task.description}</p>` : ''}
                
                <div class="task-meta">
                    ${task.category_name ? `
                        <span class="task-category">
                            <i class="fas fa-folder"></i>
                            ${task.category_name}
                        </span>
                    ` : ''}
                    ${dueDate ? `
                        <span class="task-date ${isOverdue ? 'overdue' : ''}">
                            <i class="fas fa-calendar-alt"></i>
                            ${dueDate}
                            ${isOverdue ? '<i class="fas fa-exclamation-triangle"></i>' : ''}
                        </span>
                    ` : ''}
                </div>
                
                ${tags.length > 0 ? `<div class="task-tags">${tagsHtml}</div>` : ''}
                
                <div class="task-actions">
                    <span class="status-badge status-${statusClass}">
                        ${this.getStatusText(task.status)}
                    </span>
                    
                    <div class="task-buttons">
                        ${!isCompleted ? `
                            <button class="btn-icon complete" data-action="complete" title="Tamamla">
                                <i class="fas fa-check"></i>
                            </button>
                        ` : `
                            <button class="btn-icon reopen" data-action="reopen" title="Yeniden Aç">
                                <i class="fas fa-undo"></i>
                            </button>
                        `}
                        <button class="btn-icon edit" data-action="edit" title="Düzenle">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon delete" data-action="delete" title="Sil">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    bindTaskActions() {
        document.querySelectorAll('.task-card').forEach(card => {
            const taskId = parseInt(card.dataset.taskId);
            
            card.querySelectorAll('[data-action]').forEach(button => {
                button.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const action = button.dataset.action;
                    
                    switch (action) {
                        case 'complete':
                            this.toggleTaskStatus(taskId, 'completed');
                            break;
                        case 'reopen':
                            this.toggleTaskStatus(taskId, 'pending');
                            break;
                        case 'edit':
                            const task = this.tasks.find(t => t.id === taskId);
                            this.openTaskModal(task);
                            break;
                        case 'delete':
                            this.deleteTask(taskId);
                            break;
                    }
                });
            });
        });
    }

    updateViewButtons() {
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === this.currentView);
        });
    }

    // Utility Methods
    getPriorityClass(priority) {
        const classes = { 1: 'high', 2: 'medium', 3: 'low' };
        return classes[priority] || 'medium';
    }

    getPriorityText(priority) {
        const texts = { 1: 'Yüksek', 2: 'Orta', 3: 'Düşük' };
        return texts[priority] || 'Orta';
    }

    getStatusClass(status) {
        return status.replace('-', '');
    }

    getStatusText(status) {
        const texts = {
            'pending': 'Beklemede',
            'in-progress': 'Devam Ediyor',
            'completed': 'Tamamlandı'
        };
        return texts[status] || status;
    }

    formatDateTimeForInput(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
    }

    debounce(func, delay) {
        let timeoutId;
        return (...args) => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func.apply(this, args), delay);
        };
    }

    // UI Feedback
    showLoading(show) {
        const loading = document.getElementById('loading');
        loading.classList.toggle('show', show);
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        toast.innerHTML = `
            ${message}
            <button class="toast-close">
                <i class="fas fa-times"></i>
            </button>
        `;

        container.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            toast.remove();
        }, 5000);

        // Manual close
        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.remove();
        });
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.taskManager = new TaskManager();
});

// Service Worker Registration (for offline capabilities)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}