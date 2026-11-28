import React, { useState, useEffect } from 'react';
import { CheckSquare, Plus, Check, Calendar } from 'lucide-react';
import { TaskReminder } from '../types';
import { api } from '../services/api';

export const TasksDrawer: React.FC = () => {
  const [tasks, setTasks] = useState<TaskReminder[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDueAt, setNewDueAt] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL');

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      const data = await api.getTasks();
      setTasks(data);
    } catch (e) {
      console.error('Failed to load tasks', e);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await api.createTask(newTitle.trim(), undefined, undefined, undefined, newDueAt || undefined);
      setTasks((prev) => [created, ...prev]);
      setNewTitle('');
      setNewDueAt('');
    } catch (e) {
      console.error('Failed to create task', e);
    }
  };

  const handleToggle = async (task: TaskReminder) => {
    const nextStatus = task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    try {
      const updated = await api.updateTaskStatus(task.id, nextStatus);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    } catch (e) {
      console.error('Failed to update task', e);
    }
  };

  const filtered = tasks.filter((t) => {
    if (filter === 'PENDING') return t.status === 'PENDING';
    if (filter === 'COMPLETED') return t.status === 'COMPLETED';
    return true;
  });

  return (
    <div style={{ flex: 1, padding: '24px 32px', overflowY: 'auto', background: 'var(--bg-canvas)' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)' }}>
              <CheckSquare size={22} color="var(--color-primary-accent)" /> Tasks & action items
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Manage personal action items or convert AI-extracted conversation summaries into tasks.
            </p>
          </div>
          {/* Segmented Filter Buttons */}
          <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-surface-elevated)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            {(['ALL', 'PENDING', 'COMPLETED'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                style={{
                  padding: '5px 12px',
                  fontSize: '0.78rem',
                  fontWeight: filter === key ? 600 : 400,
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  background: filter === key ? 'var(--bg-surface-active)' : 'transparent',
                  color: filter === key ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'var(--transition-fast)'
                }}
              >
                {key === 'ALL' ? 'All' : key === 'PENDING' ? 'Pending' : 'Completed'}
              </button>
            ))}
          </div>
        </div>

        {/* Task Creation Form */}
        <form
          onSubmit={handleCreate}
          style={{
            padding: '14px 16px',
            marginBottom: '20px',
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            background: 'var(--bg-surface-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px'
          }}
        >
          <input
            type="text"
            placeholder="Add a new task or action item..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="input-field"
            style={{ flex: 1, height: '38px' }}
          />
          <input
            type="datetime-local"
            value={newDueAt}
            onChange={(e) => setNewDueAt(e.target.value)}
            className="input-field"
            style={{ width: '200px', height: '38px' }}
          />
          <button type="submit" disabled={!newTitle.trim()} className="btn-primary" style={{ padding: '0 16px', height: '38px' }}>
            <Plus size={16} /> Add
          </button>
        </form>

        {/* Task Items List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No tasks match the selected filter.
            </div>
          ) : (
            filtered.map((task) => {
              const isDone = task.status === 'COMPLETED';
              return (
                <div
                  key={task.id}
                  style={{
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    opacity: isDone ? 0.6 : 1,
                    background: 'var(--bg-surface-card)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    transition: 'var(--transition-fast)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      onClick={() => handleToggle(task)}
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '6px',
                        border: isDone ? 'none' : '1.5px solid var(--border-subtle)',
                        background: isDone ? 'var(--color-success)' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      {isDone && <Check size={14} color="#ffffff" />}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)', textDecoration: isDone ? 'line-through' : 'none' }}>
                        {task.title}
                      </div>
                      {task.dueAt && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <Calendar size={12} /> Due: {new Date(task.dueAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className={`badge ${isDone ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.72rem' }}>
                    {task.status.toLowerCase()}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
