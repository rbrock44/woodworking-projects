const MAX_LENGTH = 100;

/** A typed name as a file name, without the characters Windows, macOS or Linux refuse. */
export function safeFileName(name: string, fallback: string): string {
    const safe = [...name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()]
        .slice(0, MAX_LENGTH).join('').replace(/^[. ]+|[. ]+$/g, '');
    return safe || fallback;
}

/** The names with a number added to repeats, as in `Mom (2)`. Upper and lower case count as the same. */
export function uniqueNames(names: string[]): string[] {
    const used = new Set<string>();
    return names.map(name => {
        let unique = name;
        for (let number = 2; used.has(unique.toLowerCase()); number++) {
            unique = `${name} (${number})`;
        }
        used.add(unique.toLowerCase());
        return unique;
    });
}
