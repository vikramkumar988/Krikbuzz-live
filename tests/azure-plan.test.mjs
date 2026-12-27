import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { azureDemoHost, estimate, validateParameters } from '../tools/azure-plan.mjs'

test('the deployment helper accepts either supported Azure region and rejects foreign hosts', () => {
  for (const region of ['centralindia','indiasouthcentral']) {
    const host = `krikbuzz-123.${region}.cloudapp.azure.com`
    assert.equal(azureDemoHost(host), true)
    for (const bad of ['https://' + host, host + '.example.org', 'user@' + host, 'x.' + host, host + '/path', '-' + host]) {
      assert.equal(azureDemoHost(bad), false)
    }
  }
  assert.equal(azureDemoHost('krikbuzz.example.com'), false)
})

test('42-day estimate includes traffic and contingency without double counting', () => {
  const p = estimate({ creditUsd: 100 })
  assert.equal(p.hours, 1008)
  assert.equal(p.estimatedEgressGB, 94.5)
  assert.deepEqual(p.lines, { vm: 45.15, disk: 3.65, publicIp: 5.04, bandwidth: 11.34 })
  assert.equal(p.subtotal, 65.18)
  assert.equal(p.contingency, 13.04)
  assert.equal(p.total, 78.22)
  assert.equal(p.reserve, 21.78)
  assert.equal(p.within20PercentReserve, true)
  assert.equal(estimate({ creditUsd: 80 }).within20PercentReserve, false)
  assert.throws(() => estimate({ creditUsd: 0 }))
})

test('parameter checks reject placeholders and public SSH ranges', async () => {
  const example = JSON.parse(await readFile('ops/azure/parameters.example.json', 'utf8'))
  assert.ok(validateParameters(example).length >= 2)
  const valid = { parameters: {
    location: { value: 'centralindia' }, dnsLabel: { value: 'krikbuzz-test' },
    sshSourceIp: { value: '203.0.113.10' }, sshPublicKey: { value: 'ssh-ed25519 AAAATEST test' }
  } }
  assert.deepEqual(validateParameters(valid), [])
  valid.parameters.sshSourceIp.value = '0.0.0.0/0'
  assert.ok(validateParameters(valid).some(x => x.includes('sshSourceIp')))
})

test('template keeps data services private and limits inbound ports', async () => {
  const template = JSON.parse(await readFile('ops/azure/student-vm.json', 'utf8'))
  const vm = template.resources.find(r => r.type === 'Microsoft.Compute/virtualMachines')
  assert.equal(vm.properties.hardwareProfile.vmSize, 'Standard_B2s')
  assert.equal(vm.properties.storageProfile.osDisk.managedDisk.storageAccountType, 'StandardSSD_LRS')
  assert.equal(vm.properties.storageProfile.imageReference.publisher, 'Canonical')
  assert.equal(vm.plan, undefined)
  assert.equal(vm.properties.osProfile.linuxConfiguration.disablePasswordAuthentication, true)
  const rules = template.resources.find(r => r.type === 'Microsoft.Network/networkSecurityGroups').properties.securityRules
  assert.deepEqual(rules.flatMap(r => r.properties.destinationPortRanges).sort(), ['22', '443', '80'].sort())
  assert.match(rules[0].properties.sourceAddressPrefix, /sshSourceIp.*\/32/)
})
