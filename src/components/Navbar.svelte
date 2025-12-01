<script lang="ts">
  import { onMount } from 'svelte';
  import { makeClient } from '$lib/make-client.js';
  import { resolve } from '$app/paths';

  const client = makeClient(fetch);

  // --- auth state ---
  let me: { id: number; username: string } | null = null;
  let loadingUser = false;
  let authError: string | null = null;

  // --- modal state ---
  let showLogin = false;
  let showRegister = false;

  // --- login form ---
  let loginUsername = '';
  let loginPassword = '';
  let loginLoading = false;

  // --- register form ---
  let registerUsername = '';
  let registerPassword = '';
  let registerLoading = false;

  async function refreshMe() {
    loadingUser = true;
    authError = null;
    try {
      const res = await client.user.me.$get();

      if (!res.ok) {
        if (res.status === 401) {
          me = null;
          return;
        }

        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(`Failed to fetch current user (status ${res.status}): ${body.message}`);
      }

      const body = (await res.json()) as { id: number; username: string };
      me = body;
    } catch (e) {
      console.error(e);
      authError = 'Failed to check login status';
    } finally {
      loadingUser = false;
    }
  }

  async function submitLogin(event: SubmitEvent) {
    event.preventDefault();
    loginLoading = true;
    authError = null;
    try {
      const res = await client.auth.login.$post({
        json: { username: loginUsername, password: loginPassword },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Invalid username or password');
      }

      loginUsername = '';
      loginPassword = '';
      showLogin = false;
      await refreshMe();
    } catch (e) {
      console.error(e);
      authError = 'Login failed';
    } finally {
      loginLoading = false;
    }
  }

  async function submitRegister(event: SubmitEvent) {
    event.preventDefault();
    registerLoading = true;
    authError = null;
    try {
      const res = await client.user.$post({
        json: { username: registerUsername, password: registerPassword },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Registration failed');
      }

      // Auto-login after successful registration
      const loginRes = await client.auth.login.$post({
        json: { username: registerUsername, password: registerPassword },
      });

      if (!loginRes.ok) {
        const body = (await loginRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Registered but failed to log in');
      }

      registerUsername = '';
      registerPassword = '';
      showRegister = false;
      await refreshMe();
    } catch (e) {
      console.error(e);
      authError = 'Registration failed';
    } finally {
      registerLoading = false;
    }
  }

  async function logout() {
    authError = null;
    try {
      const res = await client.auth.logout.$post();
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Logout failed');
      }
      me = null;
    } catch (e) {
      console.error(e);
      authError = 'Logout failed';
    }
  }

  onMount(refreshMe);
</script>

<nav class="navbar bg-dark text-white mb-4">
  <div class="container d-flex justify-content-between align-items-center">
    <div class="d-flex align-items-center gap-3">
      <a class="navbar-brand text-white text-decoration-none" href={resolve('/')}>CTFdont</a>
      <a class="nav-link text-white" href={resolve('/')}>Home</a>
      <a class="nav-link text-white" href={resolve('/examples/second')}>Second page</a>
    </div>

    <div class="d-flex align-items-center gap-2">
      {#if loadingUser}
        <span class="small">Checking session…</span>
      {:else if me}
        <span class="me-2">Logged in as <strong>{me.username}</strong></span>
        <button class="btn btn-outline-light btn-sm" type="button" on:click={logout}>
          Log out
        </button>
      {:else}
        <button
          class="btn btn-outline-light btn-sm"
          type="button"
          on:click={() => (showLogin = true)}
        >
          Log in
        </button>
        <button class="btn btn-primary btn-sm" type="button" on:click={() => (showRegister = true)}>
          Register
        </button>
      {/if}
    </div>
  </div>
</nav>

{#if authError}
  <div class="container">
    <div class="alert alert-danger py-2" role="alert">{authError}</div>
  </div>
{/if}

{#if showLogin}
  <button
    type="button"
    class="modal-backdrop"
    on:click={() => (showLogin = false)}
    aria-label="Close login dialog"
  ></button>
  <div class="modal d-block" tabindex="-1" role="dialog">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Log in</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            on:click={() => (showLogin = false)}
          ></button>
        </div>
        <form on:submit|preventDefault={submitLogin}>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label" for="login-username">Username</label>
              <input
                id="login-username"
                class="form-control"
                bind:value={loginUsername}
                autocomplete="username"
                required
              />
            </div>

            <div class="mb-3">
              <label class="form-label" for="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                class="form-control"
                bind:value={loginPassword}
                autocomplete="current-password"
                required
              />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" on:click={() => (showLogin = false)}>
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" disabled={loginLoading}>
              {#if loginLoading}
                Logging in…
              {:else}
                Log in
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if showRegister}
  <button
    type="button"
    class="modal-backdrop"
    on:click={() => (showRegister = false)}
    aria-label="Close registration dialog"
  ></button>
  <div class="modal d-block" tabindex="-1" role="dialog">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Register</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            on:click={() => (showRegister = false)}
          ></button>
        </div>
        <form on:submit|preventDefault={submitRegister}>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label" for="register-username">Username</label>
              <input
                id="register-username"
                class="form-control"
                bind:value={registerUsername}
                autocomplete="username"
                required
              />
            </div>

            <div class="mb-3">
              <label class="form-label" for="register-password">Password</label>
              <input
                id="register-password"
                type="password"
                class="form-control"
                bind:value={registerPassword}
                autocomplete="new-password"
                required
              />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" on:click={() => (showRegister = false)}>
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" disabled={registerLoading}>
              {#if registerLoading}
                Registering…
              {:else}
                Register
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 1040;
    border: none;
    padding: 0;
  }

  .modal {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1050;
  }
</style>
