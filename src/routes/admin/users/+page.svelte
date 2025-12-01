<script lang="ts">
  import { onMount } from 'svelte';
  import { makeClient } from '$lib/make-client.js';

  type User = {
    id: number;
    username: string;
    role: string;
    team_id: number | null;
  };

  const client = makeClient(fetch);

  let users: User[] = [];
  let loading = false;
  let error: string | null = null;

  let editingId: number | null = null;
  let editUsername = '';
  let editRole = '';
  let editTeamId: string = '';
  let saving = false;

  async function loadUsers() {
    loading = true;
    error = null;
    try {
      const res = await client.user.all.$get();

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to load users (status ${res.status})`);
      }

      const data = (await res.json()) as User[];
      users = data;
    } catch (e) {
      console.error(e);
      error = 'Failed to load users';
    } finally {
      loading = false;
    }
  }

  function startEdit(user: User) {
    editingId = user.id;
    editUsername = user.username;
    editRole = user.role;
    editTeamId = user.team_id === null ? '' : String(user.team_id);
  }

  function cancelEdit() {
    editingId = null;
    editUsername = '';
    editRole = '';
    editTeamId = '';
  }

  async function saveUser(event: SubmitEvent) {
    event.preventDefault();
    if (editingId === null) return;

    saving = true;
    error = null;
    try {
      const team_id = editTeamId === '' ? null : Number(editTeamId);

      const res = await client.user[':id'].$patch({
        param: { id: String(editingId) },
        json: {
          username: editUsername,
          role: editRole,
          team_id,
        },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to update user');
      }

      cancelEdit();
      await loadUsers();
    } catch (e) {
      console.error(e);
      error = 'Failed to update user';
    } finally {
      saving = false;
    }
  }

  async function deleteUser(id: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this user? This cannot be undone.'
    );
    if (!confirmed) return;

    error = null;
    try {
      const res = await client.user[':id'].$delete({ param: { id: String(id) } });

      if (!res.ok && res.status !== 204) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to delete user');
      }

      if (editingId === id) {
        cancelEdit();
      }
      await loadUsers();
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to delete user: ${e.message}`
          : 'Failed to delete user';
      error = message;
    }
  }

  onMount(loadUsers);
</script>

<h2 class="mb-3">Users</h2>

{#if loading}
  <p>Loading users…</p>
{:else if error}
  <p>{error}</p>
{/if}

{#if !loading && users.length === 0}
  <p>No users found.</p>
{:else}
  <ul class="list-group">
    {#each users as user (user.id)}
      <li class="list-group-item">
        {#if editingId === user.id}
          <form on:submit|preventDefault={saveUser}>
            <div class="mb-2">
              <label class="form-label" for={`username-${user.id}`}>Username</label>
              <input
                id={`username-${user.id}`}
                class="form-control"
                bind:value={editUsername}
                required
              />
            </div>
            <div class="mb-2">
              <label class="form-label" for={`role-${user.id}`}>Role</label>
              <input id={`role-${user.id}`} class="form-control" bind:value={editRole} required />
            </div>
            <div class="mb-2">
              <label class="form-label" for={`team-${user.id}`}>Team ID (optional)</label>
              <input id={`team-${user.id}`} class="form-control" bind:value={editTeamId} />
            </div>
            <button class="btn btn-primary btn-sm me-2" type="submit" disabled={saving}>
              {#if saving}
                Saving…
              {:else}
                Save
              {/if}
            </button>
            <button class="btn btn-secondary btn-sm me-2" type="button" on:click={cancelEdit}>
              Cancel
            </button>
          </form>
        {:else}
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <div><strong>{user.username}</strong></div>
              <div>Role: {user.role}</div>
              <div>Team ID: {user.team_id === null ? 'none' : user.team_id}</div>
            </div>
            <div>
              <button
                class="btn btn-outline-secondary btn-sm me-2"
                type="button"
                on:click={() => startEdit(user)}
              >
                Edit
              </button>
              <button
                class="btn btn-outline-danger btn-sm"
                type="button"
                on:click={() => deleteUser(user.id)}
              >
                Delete
              </button>
            </div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
{/if}
