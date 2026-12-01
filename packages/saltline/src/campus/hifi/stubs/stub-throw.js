// Integrator test stub (?stubs=1 only): a module that throws, to check the loader keeps the massing and reports it.
export async function build() {
  throw new Error('stub-throw: deliberate failure');
}
