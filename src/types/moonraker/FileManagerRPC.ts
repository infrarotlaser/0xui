/**
 * File Manager RPC Interface
 *
 * These endpoints manage the files and directories in Moonraker's roots (gcodes, config, ...).
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/file_manager/
 */
export interface FileManagerRPC {
    /**
     * Copies a file or directory. Paths start with their root, e.g. `config/printer.cfg`.
     */
    'server.files.copy': (params: {
        /** The file or directory to copy */
        source: string
        /** Where the copy goes */
        dest: string
    }) => Promise<{
        /** The copy that was created */
        item: { root: string; path: string }
        action: 'create_file' | 'create_dir'
    }>
}
