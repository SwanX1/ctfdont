<script lang="ts">
  import { onMount } from 'svelte';
  import { makeClient } from '$lib/make-client.js';
  import { resolve } from '$app/paths';

  type Flag = {
    id: number;
    flag: string;
    type: string;
  };

  type Challenge = {
    id: number;
    name: string;
    description: string;
    visible: boolean;
    extras: Record<string, string>;
    flags: Flag[];
  };

  const client = makeClient(fetch);

  let challenges: Challenge[] = [];
  let loading = false;
  let error: string | null = null;

  let newName = '';
  let newDescription = '';
  let creating = false;

  async function loadChallenges() {
    loading = true;
    error = null;
    try {
      const res = await client.challenges.all.$get();

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to load challenges (status ${res.status})`);
      }

      const data = (await res.json()) as Challenge[];
      challenges = data;
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to load challenges: ${e.message}`
          : 'Failed to load challenges';
      error = message;
    } finally {
      loading = false;
    }
  }

  async function createChallenge(event: SubmitEvent) {
    event.preventDefault();
    creating = true;
    error = null;
    try {
      const res = await client.challenges.$post({
        json: { name: newName, description: newDescription },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to create challenge');
      }

      newName = '';
      newDescription = '';
      await loadChallenges();
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to create challenge: ${e.message}`
          : 'Failed to create challenge';
      error = message;
    } finally {
      creating = false;
    }
  }

  onMount(loadChallenges);
</script>

<h2 class="mb-3">Challenges</h2>

{#if loading}
  <p>Loading challenges…</p>
{:else if error}
  <p>{error}</p>
{/if}

<section class="mb-4">
  <h3 class="h5 mb-2">Create challenge</h3>
  <form on:submit|preventDefault={createChallenge}>
    <div class="mb-2">
      <label class="form-label" for="new-name">Name</label>
      <input id="new-name" class="form-control" bind:value={newName} required />
    </div>
    <div class="mb-2">
      <label class="form-label" for="new-description">Description</label>
      <textarea
        id="new-description"
        class="form-control"
        rows="3"
        bind:value={newDescription}
        required
      ></textarea>
    </div>
    <button class="btn btn-primary" type="submit" disabled={creating}>
      {#if creating}
        Creating…
      {:else}
        Create
      {/if}
    </button>
  </form>
</section>

<section>
  <h3 class="h5 mb-2">Existing challenges</h3>
  {#if !loading && challenges.length === 0}
    <p>No challenges yet.</p>
  {:else}
    <ul class="list-group">
      {#each challenges as ch (ch.id)}
        <li class="list-group-item">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h4 class="h6 mb-1">{ch.name}</h4>
              <p class="mb-1">{ch.description}</p>
              <p class="mb-0">Visible: {ch.visible ? 'yes' : 'no'}</p>
            </div>
            <a
              class="btn btn-outline-secondary btn-sm"
              href={resolve(`/admin/challenges/${ch.id}`)}
            >
              Edit
            </a>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
