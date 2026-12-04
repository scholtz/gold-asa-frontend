import { useAppStore } from '@/stores/app'

/**
 * Http address of the IPFS file at the BFF of the current network.
 * Accepts the ipfs:// address or the plain hash.
 */
const getIPFSUrl = (ipfs: string) => {
  const store = useAppStore()
  return `${store.state.bff}/ipfs/${ipfs.replace('ipfs://', '')}`
}
export default getIPFSUrl
