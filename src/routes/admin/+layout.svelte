<script lang="ts">
  import { resolve } from '$app/paths';

  let { children } = $props();
</script>

<main class="container my-4">
  <h1 class="mb-3">Admin Panel</h1>

  <nav class="mb-3">
    <a class="me-3" href={resolve('/admin/challenges')}>Challenges</a>
    <a href={resolve('/admin/users')}>Users</a>
  </nav>

  {@render children()}
</main>
