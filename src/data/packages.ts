export type WebsitePackage = {
  name: string;
  price: string;
  description: string;
  cta: string;
  commerce?: boolean;
  catalogue?: string;
};

export const websitePackages: WebsitePackage[] = [
  {
    name: 'Launch',
    price: 'R1,990',
    description: 'A clean, professional landing page designed to establish your online presence and turn visitors into enquiries.',
    cta: 'Get Started',
  },
  {
    name: 'Business',
    price: 'R5,990',
    description: 'A multi-page website that gives your business room to showcase its services, build credibility and connect with customers.',
    cta: 'Get Started',
  },
  {
    name: 'Growth',
    price: 'From R10,000',
    description: 'A content-managed website that makes it easier to publish updates, manage content and grow your digital presence.',
    cta: 'Discuss Your Project',
  },
  {
    name: 'Commerce Starter',
    price: 'R12,000-R18,000',
    description: 'An online store built to help small businesses showcase products, accept orders and start selling online.',
    cta: 'Start Selling',
    commerce: true,
    catalogue: 'Up to 20 products',
  },
  {
    name: 'Commerce Pro',
    price: 'From R20,000',
    description: 'A more advanced e-commerce solution designed for larger product catalogues, expanding operations and more demanding business needs.',
    cta: 'Build Your Store',
    commerce: true,
    catalogue: 'Up to 200 products',
  },
  {
    name: 'Custom Systems',
    price: 'Custom Quote',
    description: 'Tailored web applications and digital systems built around your business processes, workflows and specific requirements.',
    cta: 'Request a Quote',
  },
];
