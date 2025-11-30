<script lang="ts">
  // import { makeClient } from '$lib/make-client.js';
  // import { onMount } from 'svelte';
  export let data: { statusMessage: string } = {
    statusMessage: 'Loading...',
  };
  // const client = makeClient(fetch);

  // Note: placeholder route /api/status no longer exists
  // onMount(async () => {
  //   const res = await client.status.$get();
  //   const json = await res.json();
  //   data.statusMessage = json.message;
  // });
</script>

<h1>API Status message:</h1>

<p>{data.statusMessage}</p>
