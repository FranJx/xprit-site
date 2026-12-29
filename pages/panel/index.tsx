import type { GetServerSideProps } from 'next'

export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: '/panel/instagram', permanent: false } })
export default function Panel() { return null }
