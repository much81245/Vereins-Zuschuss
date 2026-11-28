// src/app/(auth)/layout.tsx
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-6 py-8">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
