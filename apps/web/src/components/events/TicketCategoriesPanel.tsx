'use client';

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ApiClientError,
  createTicket,
  deleteTicket,
  updateTicket,
  type TicketCategory,
} from '@/lib/api';

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface TicketCategoriesPanelProps {
  eventId: string;
  tickets: TicketCategory[];
  onRefresh: () => Promise<void>;
}

export function TicketCategoriesPanel({
  eventId,
  tickets,
  onRefresh,
}: TicketCategoriesPanelProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [capacity, setCapacity] = useState('50');
  const [regStart, setRegStart] = useState('');
  const [regEnd, setRegEnd] = useState('');
  const [editingTicket, setEditingTicket] = useState<TicketCategory | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCapacity, setEditCapacity] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editActive, setEditActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [ticketToDelete, setTicketToDelete] = useState<TicketCategory | null>(null);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const capNum = Number(capacity);
    if (!name.trim() || !Number.isInteger(capNum) || capNum < 1) {
      setErrorMsg('Provide a ticket category name and capacity of at least 1.');
      return;
    }

    setBusy(true);
    try {
      await createTicket(eventId, {
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
        capacity: capNum,
        registrationStartAt: regStart ? new Date(regStart).toISOString() : null,
        registrationEndAt: regEnd ? new Date(regEnd).toISOString() : null,
      });
      setName('');
      setDescription('');
      setCapacity('50');
      setRegStart('');
      setRegEnd('');
      setSuccessMsg('Ticket category created.');
      await onRefresh();
    } catch (error) {
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to create ticket.');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(ticket: TicketCategory) {
    setErrorMsg('');
    setSuccessMsg('');
    setEditingTicket(ticket);
    setEditName(ticket.name);
    setEditDescription(ticket.description ?? '');
    setEditCapacity(String(ticket.capacity));
    setEditStart(toLocalInput(ticket.registrationStartAt));
    setEditEnd(toLocalInput(ticket.registrationEndAt));
    setEditActive(ticket.isActive);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingTicket) return;
    setErrorMsg('');
    setSuccessMsg('');

    const capNum = Number(editCapacity);
    if (!editName.trim() || !Number.isInteger(capNum) || capNum < 1) {
      setErrorMsg('Provide a valid name and capacity of at least 1.');
      return;
    }

    setBusy(true);
    try {
      await updateTicket(eventId, editingTicket.id, {
        name: editName.trim(),
        description: editDescription.trim() ? editDescription.trim() : null,
        capacity: capNum,
        registrationStartAt: editStart ? new Date(editStart).toISOString() : null,
        registrationEndAt: editEnd ? new Date(editEnd).toISOString() : null,
        isActive: editActive,
      });
      setEditingTicket(null);
      setSuccessMsg('Ticket category updated.');
      await onRefresh();
    } catch (error) {
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to update ticket.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!ticketToDelete) return;
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      await deleteTicket(eventId, ticketToDelete.id);
      setTicketToDelete(null);
      setSuccessMsg('Ticket category deleted.');
      await onRefresh();
    } catch (error) {
      setTicketToDelete(null);
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to delete ticket.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="tickets-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="tickets-heading" className="text-base font-semibold text-slate-900">
            Ticket Categories &amp; Capacity
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            All registrations are free. Remaining seats are calculated authoritatively on the server.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
          {successMsg}
        </div>
      )}

      {tickets.length === 0 ? (
        <div className="mb-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
          No ticket categories yet. Create at least one category (for example, General Pass or Student Pass) below.
        </div>
      ) : (
        <div className="mb-6 space-y-3">
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              {editingTicket?.id === ticket.id ? (
                <form onSubmit={handleSaveEdit} className="space-y-3" noValidate>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField id={`edit-name-${ticket.id}`} label="Name" required>
                      <input
                        id={`edit-name-${ticket.id}`}
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField id={`edit-cap-${ticket.id}`} label="Capacity" required>
                      <input
                        id={`edit-cap-${ticket.id}`}
                        type="number"
                        min={Math.max(1, ticket.registeredCount)}
                        required
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField id={`edit-desc-${ticket.id}`} label="Description">
                      <input
                        id={`edit-desc-${ticket.id}`}
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField id={`edit-start-${ticket.id}`} label="Reg. opens (optional)">
                      <input
                        id={`edit-start-${ticket.id}`}
                        type="datetime-local"
                        value={editStart}
                        onChange={(e) => setEditStart(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField id={`edit-end-${ticket.id}`} label="Reg. closes (optional)">
                      <input
                        id={`edit-end-${ticket.id}`}
                        type="datetime-local"
                        value={editEnd}
                        onChange={(e) => setEditEnd(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </FormField>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={editActive}
                          onChange={(e) => setEditActive(e.target.checked)}
                        />
                        Active category
                      </label>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditingTicket(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save ticket
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{ticket.name}</span>
                      <StatusBadge value={ticket.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </div>
                    {ticket.description && (
                      <p className="mt-1 text-xs text-slate-600">{ticket.description}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-600">
                      Capacity: <strong>{ticket.capacity}</strong> &bull; Registered:{' '}
                      <strong>{ticket.registeredCount}</strong> &bull; Remaining:{' '}
                      <strong>{ticket.remainingSeats}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(ticket)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                    >
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setTicketToDelete(ticket)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-4 border-t border-slate-200 pt-5" noValidate>
        <h3 className="text-sm font-semibold text-slate-900">Add Ticket Category</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="new-ticket-name" label="Category name" required>
            <input
              id="new-ticket-name"
              type="text"
              required
              placeholder="e.g. General Pass"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </FormField>
          <FormField id="new-ticket-cap" label="Capacity" required>
            <input
              id="new-ticket-cap"
              type="number"
              min={1}
              required
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </FormField>
          <FormField id="new-ticket-desc" label="Description (optional)">
            <input
              id="new-ticket-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </FormField>
          <FormField id="new-ticket-start" label="Registration opens (optional)">
            <input
              id="new-ticket-start"
              type="datetime-local"
              value={regStart}
              onChange={(e) => setRegStart(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </FormField>
          <FormField id="new-ticket-end" label="Registration closes (optional)">
            <input
              id="new-ticket-end"
              type="datetime-local"
              value={regEnd}
              onChange={(e) => setRegEnd(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </FormField>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          {busy ? 'Saving...' : 'Add ticket category'}
        </button>
      </form>

      <ConfirmDialog
        open={ticketToDelete !== null}
        title={`Delete "${ticketToDelete?.name ?? ''}"?`}
        description="Categories with existing registrations cannot be deleted. You can deactivate them instead."
        confirmLabel="Delete category"
        busy={busy}
        onCancel={() => setTicketToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
