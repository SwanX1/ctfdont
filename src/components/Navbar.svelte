<script lang="ts">
  import { onMount } from 'svelte';
  import { makeClient } from '$lib/make-client.js';
  import { resolve } from '$app/paths';

  const client = makeClient(fetch);

  // --- auth state ---
  let me: { id: number; username: string; role?: string | undefined } | null = null;
  let loadingUser = false;
  let authError: string | null = null;

  // --- auth dialog state ---
  let showAuthDialog = false;
  let isRegisterMode = false; // false = login, true = register

  // --- login form ---
  let loginUsername = '';
  let loginPassword = '';
  let loginLoading = false;

  // --- register form ---
  let registerUsername = '';
  let registerPassword = '';
  let registerLoading = false;
  let registerEmail = '';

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

      const body = (await res.json()) as { id: number; username: string; role?: string };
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
      showAuthDialog = false;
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
        json: {
          username: registerUsername,
          password: registerPassword,
          // TODO: include email once the server accepts it
          // email: registerEmail,
        },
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
      registerEmail = '';
      showAuthDialog = false;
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
      <a class="nav-link text-white" href={resolve('/challenges')}>Challenges</a>
      {#if me?.role === 'admin'}
        <a class="nav-link text-white" href={resolve('/admin/challenges')}>Admin</a>
      {/if}
      <!-- <a class="nav-link text-white" href={resolve('/teams')}>Teams</a>
      <a class="nav-link text-white" href={resolve('/scoreboard')}>Scoreboard</a> -->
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
          on:click={() => {
            showAuthDialog = true;
            isRegisterMode = false;
          }}
        >
          Log in
        </button>
      {/if}
    </div>
  </div>
</nav>
{#if showAuthDialog}
  <button
    type="button"
    class="modal-backdrop"
    on:click={() => (showAuthDialog = false)}
    aria-label="Close auth dialog"
  ></button>
  <div class="modal d-block" tabindex="-1" role="dialog">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">{isRegisterMode ? 'Register' : 'Log in'}</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            on:click={() => (showAuthDialog = false)}
          ></button>
        </div>

        {#if authError}
          <div class="container">
            <div class="alert alert-danger py-2" role="alert">{authError}</div>
          </div>
        {/if}

        {#if isRegisterMode}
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
                <label class="form-label" for="register-email">Email</label>
                <input
                  id="register-email"
                  type="email"
                  class="form-control"
                  bind:value={registerEmail}
                  autocomplete="email"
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
            <div class="modal-footer d-flex justify-content-between">
              <div>
                <button
                  type="button"
                  class="btn btn-link p-0 me-3"
                  on:click={() => (isRegisterMode = false)}
                >
                  Already have an account? Log in
                </button>
              </div>
              <div>
                <button type="submit" class="btn btn-primary" disabled={registerLoading}>
                  {#if registerLoading}
                    Registering…
                  {:else}
                    Register
                  {/if}
                </button>
              </div>
            </div>
          </form>
        {:else}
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
            <div class="modal-footer d-flex justify-content-between">
              <div>
                <button
                  type="button"
                  class="btn btn-link p-0 me-3"
                  on:click={() => (isRegisterMode = true)}
                >
                  Need an account? Register
                </button>
              </div>
              <div>
                <button type="submit" class="btn btn-primary" disabled={loginLoading}>
                  {#if loginLoading}
                    Logging in…
                  {:else}
                    Log in
                  {/if}
                </button>
              </div>
            </div>
          </form>
        {/if}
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
