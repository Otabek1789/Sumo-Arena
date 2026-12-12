import { redirect } from 'next/navigation';

// Mavjud bo'lmagan manzil ochilsa, standart inglizcha "404" sahifasi o'rniga bosh sahifaga qaytaramiz.
export default function UnknownPage() {
  redirect('/');
}
