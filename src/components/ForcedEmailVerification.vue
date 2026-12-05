<script setup lang="ts">
import { bffAccount } from '@/scripts/axios/BFF'
import { useAppStore } from '@/stores/app'
import { onMounted, reactive, watch } from 'vue'
import EmailValidationComponent from '@/components/EmailValidationComponent.vue'
import ProgressSpinner from '@/components/ui/UiSpinner.vue'
import Message from '@/components/ui/UiMessage.vue'
import Button from '@/components/ui/UiButton.vue'
const store = useAppStore()

const status = reactive({
  loadingState: false,
  error: ''
})

let loadRun = 0
/** Loads the account of the logged in user from the BFF. A failure is shown with a retry, never an endless spinner. */
async function getAccount(silent = false) {
  const header = store.state.authState?.arc14Header
  if (!header) return
  const run = ++loadRun
  // a silent reload (after the email was verified) keeps the page, and the form on it, as it is
  if (!silent) status.loadingState = true
  status.error = ''
  try {
    const account = await bffAccount(header)
    // the user may have logged out or switched the account in the meantime
    if (run !== loadRun || store.state.authState?.arc14Header !== header) return
    store.state.account = account
  } catch (e: any) {
    if (run !== loadRun) return
    console.error('failed to load the account', e)
    if (silent) return
    const code = e?.response?.status
    status.error =
      code === 401 || code === 403
        ? 'The server did not accept your login.'
        : e?.response?.data?.title || e?.message || 'Unknown error'
  } finally {
    if (run === loadRun) status.loadingState = false
  }
}

watch(store.state.authState, async () => {
  if (store.state.authState?.arc14Header) {
    if (!store.state.account && !status.loadingState && !status.error) await getAccount()
  } else {
    loadRun++ // drop the answer of a request that is still running
    status.loadingState = false
    status.error = ''
    store.state.account = null
  }
})
async function reloadAccount(): Promise<void> {
  await getAccount(true)
}
async function logout() {
  await store.state.authComponent?.logout()
}
onMounted(async () => {
  store.state.reloadAccount = reloadAccount
  if (!store.state.account?.termsAndConditions) await getAccount()
})
</script>

<template>
  <div class="forced">
    <div v-if="store.state.authState?.account && store.state.authState?.arc14Header">
      <div v-if="status.loadingState" class="container forced__msg" data-testid="account-loading">
        <Message
          >We are loading your account information
          <ProgressSpinner
            style="width: 1em; height: 1em"
            strokeWidth="8"
            animationDuration=".5s"
            class="forced__spinner"
          />
        </Message>
      </div>
      <div v-else-if="status.error" class="container forced__msg" data-testid="account-error">
        <Message severity="error">
          We could not load your account information: {{ status.error }}
        </Message>
        <div class="forced__actions">
          <Button @click="getAccount()">Try again</Button>
          <Button severity="secondary" @click="logout">Log out</Button>
        </div>
      </div>
      <div v-else-if="!store.state.account?.email">
        <EmailValidationComponent />
      </div>
      <slot v-else></slot>
    </div>
    <slot v-else></slot>
  </div>
</template>

<style scoped>
.forced {
  flex: 1 1 auto;
}
.forced__msg {
  padding-top: 2rem;
}
.forced__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1rem;
}
.forced__spinner {
  margin: 0 0.25rem;
  vertical-align: middle;
}
</style>
