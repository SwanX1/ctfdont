<script lang="ts">
  import Navbar from '../components/Navbar.svelte';
  let { children } = $props();
</script>

<svelte:head>
  <title>CTFdont</title>
</svelte:head>

<Navbar />
{@render children()}
