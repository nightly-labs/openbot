package run.openbot.mobile.wear.core

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object WatchKeychain {
  private const val PROVIDER = "AndroidKeyStore"
  private const val SIGNING_ALIAS = "run.openbot.mobile.watch.direct.signing-key"
  private const val STORAGE_ALIAS = "run.openbot.mobile.watch.direct.storage-key"
  private const val PREFERENCES = "run.openbot.mobile.watch.direct"
  private const val CREDENTIALS = "credentials"
  private const val IV_BYTES = 12
  private const val TAG_BITS = 128

  private val lock = Any()
  @Volatile private var preferences: SharedPreferences? = null

  fun install(context: Context) {
    if (preferences == null) {
      preferences = context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
    }
  }

  private fun keyStore(): KeyStore = KeyStore.getInstance(PROVIDER).apply { load(null) }

  fun signingKey(): WatchSigningKey =
    synchronized(lock) {
      existingSigningKey() ?: run {
        createSigningKey()
        existingSigningKey() ?: throw IllegalStateException("The watch signing key is not available.")
      }
    }

  fun existingSigningKey(): WatchSigningKey? =
    try {
      val store = keyStore()
      val privateKey = store.getKey(SIGNING_ALIAS, null) as? PrivateKey
      val publicKey = store.getCertificate(SIGNING_ALIAS)?.publicKey as? ECPublicKey
      if (privateKey == null || publicKey == null) {
        null
      } else {
        WatchSigningKey(privateKey, Base64Url.encode(WatchCrypto.rawPublicKey(publicKey)))
      }
    } catch (_: Exception) {
      null
    }

  private fun createSigningKey() {
    try {
      generateSigningKey(strongBox = true)
    } catch (_: StrongBoxUnavailableException) {
      generateSigningKey(strongBox = false)
    } catch (_: java.security.ProviderException) {
      generateSigningKey(strongBox = false)
    }
  }

  private fun generateSigningKey(strongBox: Boolean) {
    val spec =
      KeyGenParameterSpec.Builder(SIGNING_ALIAS, KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY)
        .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
        .setDigests(KeyProperties.DIGEST_SHA256)
        .setIsStrongBoxBacked(strongBox)
        .build()
    val generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, PROVIDER)
    generator.initialize(spec)
    generator.generateKeyPair()
  }

  fun credentials(): WatchDirectCredentials? {
    val sealed = preferences?.getString(CREDENTIALS, null) ?: return null
    return try {
      val bytes = Base64.decode(sealed, Base64.NO_WRAP)
      val key = storageKey(create = false) ?: return null
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
      val plaintext = cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES)
      WatchDirectCredentials.decode(plaintext.toString(Charsets.UTF_8))
    } catch (_: Exception) {
      null
    }
  }

  fun save(credentials: WatchDirectCredentials) {
    try {
      val key = storageKey(create = true) ?: return
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, key)
      val sealed = cipher.iv + cipher.doFinal(credentials.encode().toString().toByteArray(Charsets.UTF_8))
      preferences?.edit()?.putString(CREDENTIALS, Base64.encodeToString(sealed, Base64.NO_WRAP))?.commit()
    } catch (_: Exception) {
      return
    }
  }

  fun removeCredentials() {
    preferences?.edit()?.remove(CREDENTIALS)?.commit()
  }

  fun removeAll() {
    removeCredentials()
    synchronized(lock) {
      try {
        val store = keyStore()
        store.deleteEntry(SIGNING_ALIAS)
        store.deleteEntry(STORAGE_ALIAS)
      } catch (_: Exception) {
        return
      }
    }
  }

  private fun storageKey(create: Boolean): SecretKey? =
    synchronized(lock) {
      val store = keyStore()
      (store.getKey(STORAGE_ALIAS, null) as? SecretKey) ?: if (!create) null else {
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
        generator.init(
          KeyGenParameterSpec.Builder(STORAGE_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build(),
        )
        generator.generateKey()
      }
    }
}
