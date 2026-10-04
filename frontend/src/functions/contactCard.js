export function contactCard(person = {}) {
    const escape = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    const [firstName = '', ...rest] = (person.name ?? '').trim().split(/\s+/);
    const vcfText = [
        'BEGIN:VCARD', 'VERSION:3.0',
        `N:${escape(rest.join(' '))};${escape(firstName)};;;`,
        `FN:${escape(person.name || 'Contact')}`,
        `ORG:${escape(person.office)}`, `TITLE:${escape(person.role)}`,
        `TEL;TYPE=WORK:${escape(person.phone)}`, `EMAIL:${escape(person.email)}`,
        `NOTE:${escape(person.officeHours ? `Office Hours: ${person.officeHours}` : '')}`,
        'END:VCARD', '',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([vcfText], { type: 'text/vcard' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${person.name || 'contact'}.vcf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return vcfText;
}
