import './globals.css'
import { Orbitron } from 'next/font/google'

const orbitron = Orbitron({ 
  subsets: ['latin'],
  variable: '--font-orbitron',
})

export const metadata = {
  title: 'C4 Vitamin Bar | Digital Menu',
  description: 'Experience the future of energy drinks',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${orbitron.variable}`}>
      <body
        suppressHydrationWarning
        className="bg-[#1a1a1a] text-white min-h-screen font-sans"
      >
        {children}
      </body>
    </html>
  )
}