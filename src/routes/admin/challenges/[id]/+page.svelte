<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { makeClient } from '$lib/make-client.js';
  import { resolve } from '$app/paths';

  type Flag = {
    id?: number;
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

  const id = Number(page.params.id);

  let challenge: Challenge | null = null;
  let loading = false;
  let saving = false;
  let deleting = false;
  let error: string | null = null;
  let info: string | null = null;

  // Editable fields
  let name = '';
  let description = '';
  let visible = false;

  type ExtraItem = { key: string; value: string | null };
  let extras: ExtraItem[] = [];

  let flags: Flag[] = [];

  async function loadChallenge() {
    loading = true;
    error = null;
    info = null;
    try {
      const res = await client.challenges[':id'].$get({ param: { id: String(id) } });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to load challenge (status ${res.status})`);
      }

      const data = (await res.json()) as Challenge;
      challenge = data;

      name = data.name;
      description = data.description;
      visible = data.visible;

      extras = Object.entries(data.extras ?? {}).map(([key, value]) => ({ key, value }));
      if (extras.length === 0) {
        extras = [];
      }

      flags = [...(data.flags ?? [])];
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to load challenge: ${e.message}`
          : 'Failed to load challenge';
      error = message;
    } finally {
      loading = false;
    }
  }

  function addExtra() {
    extras = [...extras, { key: '', value: '' }];
  }

  function removeExtra(index: number) {
    if (extras[index]) {
      extras[index].value = null;
    }
  }

  function addFlag() {
    flags = [...flags, { flag: '', type: 'static' }];
  }

  function removeFlag(index: number) {
    flags = flags.filter((_, i) => i !== index);
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!challenge) return;

    saving = true;
    error = null;
    info = null;

    try {
      const extrasPayload: Record<string, string | null> = {};
      for (const item of extras) {
        if (!item.key) continue;
        extrasPayload[item.key] = item.value;
      }

      const res = await client.challenges[':id'].$patch({
        param: { id: String(challenge.id) },
        json: {
          name,
          description,
          visible,
          extras: extrasPayload,
          flags: flags
            .filter((f) => f.flag.trim().length > 0)
            .map((f) => ({
              flag: f.flag,
              type: f.type || 'static',
            })),
        },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to save challenge');
      }

      info = 'Challenge saved';
      await loadChallenge();
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to save challenge: ${e.message}`
          : 'Failed to save challenge';
      error = message;
    } finally {
      saving = false;
    }
  }

  async function deleteChallenge() {
    if (!challenge) return;
    const confirmed = window.confirm(
      'Are you sure you want to delete this challenge? This cannot be undone.'
    );
    if (!confirmed) return;

    deleting = true;
    error = null;
    info = null;
    try {
      const res = await client.challenges[':id'].$delete({ param: { id: String(challenge.id) } });

      if (!res.ok && res.status !== 204) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to delete challenge');
      }

      info = 'Challenge deleted';
      challenge = null;

      // Navigate away after deletion
      window.location.href = resolve('/admin/challenges');
    } catch (e) {
      console.error(e);
      const message =
        e instanceof Error && e.message
          ? `Failed to delete challenge: ${e.message}`
          : 'Failed to delete challenge';
      error = message;
    } finally {
      deleting = false;
    }
  }

  onMount(loadChallenge);
</script>

<h2 class="mb-3">Edit Challenge</h2>

{#if loading}
  <p>Loading challenge…</p>
{:else if error}
  <p>{error}</p>
{:else if !challenge}
  <p>Challenge not found.</p>
{:else}
  {#if info}
    <p>{info}</p>
  {/if}

  <form on:submit|preventDefault={save}>
    <div class="mb-3">
      <label class="form-label" for="name">Name</label>
      <input id="name" class="form-control" bind:value={name} required />
    </div>

    <div class="mb-3">
      <label class="form-label" for="description">Description</label>
      <textarea id="description" class="form-control" rows="4" bind:value={description} required
      ></textarea>
    </div>

    <div class="form-check mb-3">
      <input id="visible" class="form-check-input" type="checkbox" bind:checked={visible} />
      <label class="form-check-label" for="visible">Visible to players</label>
    </div>

    <section class="mb-3">
      <h3 class="h6 mb-2">Extras</h3>
      {#if extras.length === 0}
        <p class="mb-2">No extras defined.</p>
      {/if}
      {#each extras as extra, index (extra.key)}
        <div class="d-flex mb-2 gap-2">
          <input class="form-control" placeholder="Key" bind:value={extra.key} />
          <input class="form-control" placeholder="Value" bind:value={extra.value} />
          <button
            type="button"
            class="btn btn-outline-danger btn-sm"
            on:click={() => removeExtra(index)}
          >
            Remove
          </button>
        </div>
      {/each}
      <button type="button" class="btn btn-outline-secondary btn-sm" on:click={addExtra}>
        Add extra
      </button>
    </section>

    <section class="mb-3">
      <h3 class="h6 mb-2">Flags</h3>
      {#if flags.length === 0}
        <p class="mb-2">No flags defined.</p>
      {/if}
      {#each flags as flag, index (flag.id)}
        <div class="mb-2">
          <div class="mb-1">
            <label class="form-label" for={`flag-${index}`}>Flag</label>
            <input id={`flag-${index}`} class="form-control" bind:value={flag.flag} />
          </div>
          <div class="mb-1">
            <label class="form-label" for={`flag-type-${index}`}>Type</label>
            <input id={`flag-type-${index}`} class="form-control" bind:value={flag.type} />
          </div>
          <button
            type="button"
            class="btn btn-outline-danger btn-sm"
            on:click={() => removeFlag(index)}
          >
            Remove
          </button>
        </div>
      {/each}
      <button type="button" class="btn btn-outline-secondary btn-sm" on:click={addFlag}>
        Add flag
      </button>
    </section>

    {#if error}
      <p>{error}</p>
    {/if}

    <div class="d-flex gap-2 mt-3">
      <button class="btn btn-primary" type="submit" disabled={saving}>
        {#if saving}
          Saving…
        {:else}
          Save
        {/if}
      </button>
      <button
        class="btn btn-outline-danger"
        type="button"
        disabled={deleting}
        on:click={deleteChallenge}
      >
        {#if deleting}
          Deleting…
        {:else}
          Delete challenge
        {/if}
      </button>
    </div>
  </form>
{/if}
