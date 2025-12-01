<script lang="ts">
  import { onMount } from 'svelte';
  import { makeClient } from '$lib/make-client.js';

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
      challenges = data.filter((c) => c.visible);
    } catch (e) {
      console.error(e);
      error = 'Failed to load challenges';
    } finally {
      loading = false;
    }
  }

  onMount(loadChallenges);
</script>

<main class="container my-4">
  <h1 class="mb-3">Challenges</h1>

  {#if loading}
    <p>Loading challenges…</p>
  {:else if error}
    <p>{error}</p>
  {:else if challenges.length === 0}
    <p>No challenges are available yet.</p>
  {:else}
    <ul class="list-group">
      {#each challenges as challenge (challenge.id)}
        <li class="list-group-item">
          <h2 class="h5 mb-1">{challenge.name}</h2>
          <p class="mb-1">{challenge.description}</p>
        </li>
      {/each}
    </ul>
  {/if}
</main>
