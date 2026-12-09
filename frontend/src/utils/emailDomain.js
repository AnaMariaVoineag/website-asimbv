// Universitatea Transilvania addresses: students use @student.unitbv.ro, staff @unitbv.ro.
// Keep in sync with EmailFormat.UniversityDomains in the backend.
export const UNIVERSITY_DOMAINS = ['student.unitbv.ro', 'unitbv.ro'];

/**
 * True for a mistyped university address (name@unitbv.student.ro, name@student.unitbv.com): the domain
 * mentions unitbv but is not one of UNIVERSITY_DOMAINS. Other addresses (gmail, companies) are fine.
 */
export const isMistypedUniversityDomain = (email) => {
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  return domain.includes('unitbv') && !UNIVERSITY_DOMAINS.includes(domain);
};
