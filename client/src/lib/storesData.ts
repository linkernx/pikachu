export interface PartnerStore {
  slug: string;
  name: string;
  name_bn: string;
  rate: number;
  category: string;
  category_bn: string;
  url: string;
  color: string;
  logo: string;
  short: string;
  short_bn: string;
  steps_en: string[];
  steps_bn: string[];
}

export const PARTNER_STORES: PartnerStore[] = [
  {
    slug: 'fabrilife',
    name: 'FabriLife',
    name_bn: 'ফ্যাব্রিলাইফ',
    rate: 2,
    category: 'Fashion',
    category_bn: 'ফ্যাশন',
    url: 'https://fabrilife.com/r/LINKERNX10',
    logo: '/partners/fabrilife.png',
    color: 'from-[#07402c] to-[#0d6b47]',
    short: "Men's premium hoodies, sweatshirts and fashion from a Bangladeshi brand.",
    short_bn: 'বাংলাদেশি ব্র্যান্ডের পুরুষদের প্রিমিয়াম হুডি, সোয়েটশার্ট ও ফ্যাশন।',
    steps_en: [
      'Sign in to RibhLife before clicking through, so your visit can be linked.',
      'Click "Go to Shop" to open FabriLife. Use code LINKERNX10 at checkout for 10% off — the code starts working once FabriLife activates the account.',
      'Complete your purchase on FabriLife and keep your order ID or receipt.',
      'Cashback is confirmed only after FabriLife verifies the fully delivered order.'
    ],
    steps_bn: [
      'ক্লিক করার আগে RibhLife-এ সাইন ইন করুন।',
      '"Go to Shop" বাটনে ক্লিক করে ফ্যাব্রিলাইফ খুলুন। চেকআউটে LINKERNX10 কোডে ১০ পার্সেন্ট ছাড় — ফ্যাব্রিলাইফ অ্যাকাউন্ট চালু করলেই কোডটি কাজ করবে।',
      'ফ্যাব্রিলাইফে কেনাকাটা শেষ করে অর্ডার আইডি বা রসিদ সংরক্ষণ করুন।',
      'সম্পূর্ণ ডেলিভারি হওয়া অর্ডার ফ্যাব্রিলাইফ যাচাই করার পরই ক্যাশব্যাক কনফার্ম হবে।'
    ]
  }
];
